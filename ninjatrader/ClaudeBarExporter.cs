#region Using declarations
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Threading;
using NinjaTrader.Cbi;
using NinjaTrader.Data;
#endregion

// Streams MNQ / ES bars to CSV for the trade charts of SJ Journal.
// Read-only: it only requests market data and never touches accounts, positions or orders.
//
// Needs a PC clock set to New York time.
//
// Output: Documents\sj-journal-sync\nt-live\<SYM>_<TF>.csv (SYM = MNQ1 / ES1,
// TF = 1m 5m 15m 1H 1D 1W), same columns as TradingView
// exports: time (bar OPEN time, ISO with offset; 1D/1W as a plain date), open, high, low,
// close, Volume. Only closed bars are written (judged by time, see ClosedCount); a file is
// rewritten as soon as another bar of that series has closed, on the next tick or within
// 30 seconds when no tick follows (the 17:00 break, Friday close).
// status.json in the same folder records the contracts, connection state and last writes.
namespace NinjaTrader.NinjaScript.AddOns
{
	public class ClaudeBarExporter : AddOnBase
	{
		private static readonly string OutDir = Path.Combine(
			Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "sj-journal-sync", "nt-live");
		private const string Hours = "CME US Index Futures ETH";

		private class Spec
		{
			public string Label;
			public BarsPeriodType Type;
			public int Value;
			public int BarsBack;
			public Spec(string label, BarsPeriodType type, int value, int barsBack)
			{
				Label = label; Type = type; Value = value; BarsBack = barsBack;
			}
		}

		private class Feed
		{
			public string Symbol;
			public Spec Spec;
			public BarsRequest Request;
			public Bars Bars;
			public EventHandler<BarsUpdateEventArgs> Handler;
			public DateTime LastWrite = DateTime.MinValue;
			public int Rows;
			public readonly object Gate = new object();
		}

		// 1m covers ~6 weeks so 5m/15m/1H can also be rebuilt from it; the HTF series come
		// straight from NinjaTrader so their history is long enough for W/D/4H/1H PD arrays.
		private static readonly Spec[] Specs =
		{
			new Spec("1m", BarsPeriodType.Minute, 1, 60000),
			new Spec("5m", BarsPeriodType.Minute, 5, 15000),
			new Spec("15m", BarsPeriodType.Minute, 15, 6000),
			new Spec("1H", BarsPeriodType.Minute, 60, 3000),
			new Spec("1D", BarsPeriodType.Day, 1, 1000),
			new Spec("1W", BarsPeriodType.Week, 1, 400),
		};

		private static readonly string[] Roots = { "MNQ", "ES" };

		private readonly List<Feed> feeds = new List<Feed>();
		private readonly Dictionary<string, string> contracts = new Dictionary<string, string>();
		private readonly object feedsGate = new object();
		private Timer rollTimer;
		private Timer flushTimer;
		private readonly object restartGate = new object();
		private DateTime lastStart = DateTime.MinValue;
		private int repairs;
		// seconds to wait after a start before judging the data again; grows so that a hole
		// the server cannot fill (exchange halt, holiday) does not cause endless reloads
		private static readonly int[] RepairWait = { 60, 60, 120, 240, 480, 960, 1800 };

		protected override void OnStateChange()
		{
			if (State == State.SetDefaults)
			{
				Name = "ClaudeBarExporter";
				Description = "Writes MNQ/ES bars to CSV for SJ Journal (read-only).";
			}
			else if (State == State.Active)
			{
				Start();
				// a futures roll changes the front month: check every hour and restart if it did
				rollTimer = new Timer(CheckRoll, null, TimeSpan.FromHours(1), TimeSpan.FromHours(1));
				// bars that close without a following tick (Friday 17:00, the 17:00 break)
				// are picked up by this sweep instead of waiting for the next session
				flushTimer = new Timer(Flush, null, TimeSpan.FromSeconds(30), TimeSpan.FromSeconds(30));
			}
			else if (State == State.Terminated)
			{
				if (rollTimer != null)
				{
					rollTimer.Dispose();
					rollTimer = null;
				}
				if (flushTimer != null)
				{
					flushTimer.Dispose();
					flushTimer = null;
				}
				Stop();
			}
		}

		private void Start()
		{
			try
			{
				lastStart = DateTime.Now;
				Directory.CreateDirectory(OutDir);
				lock (feedsGate)
				{
					foreach (string root in Roots)
					{
						Instrument instrument = FrontMonth(root);
						if (instrument == null)
						{
							Log("no instrument found for " + root);
							continue;
						}
						contracts[root] = instrument.FullName;
						foreach (Spec spec in Specs)
							StartFeed(root == "MNQ" ? "MNQ1" : "ES1", instrument, spec);
					}
				}
				WriteStatus();
			}
			catch (Exception ex)
			{
				Log("start failed: " + ex.Message);
			}
		}

		private void StartFeed(string symbol, Instrument instrument, Spec spec)
		{
			Feed feed = new Feed { Symbol = symbol, Spec = spec };
			BarsRequest request = new BarsRequest(instrument, spec.BarsBack);
			request.BarsPeriod = new BarsPeriod { BarsPeriodType = spec.Type, Value = spec.Value };
			request.TradingHours = TradingHours.Get(Hours);
			// back-adjusted continuous history, like TradingView MNQ1! with B-ADJ on
			request.MergePolicy = MergePolicy.MergeBackAdjusted;
			feed.Request = request;
			feed.Handler = (sender, e) => OnUpdate(feed, e);
			request.Update += feed.Handler;
			feeds.Add(feed);

			request.Request(new Action<BarsRequest, ErrorCode, string>((bars, errorCode, errorMessage) =>
			{
				if (errorCode != ErrorCode.NoError)
				{
					Log(string.Format("{0} {1}: request failed {2} {3}", symbol, spec.Label, errorCode, errorMessage));
					return;
				}
				lock (feed.Gate)
				{
					Bars b = bars.Bars;
					feed.Bars = b;
					int closed = ClosedCount(feed.Spec, b.Count, b.GetTime);
					WriteFeed(feed, closed, b.GetTime, b.GetOpen, b.GetHigh, b.GetLow, b.GetClose, i => (double)b.GetVolume(i));
				}
				WriteStatus();
			}));
		}

		private void OnUpdate(Feed feed, BarsUpdateEventArgs e)
		{
			try
			{
				bool wrote = false;
				lock (feed.Gate)
				{
					BarsSeries s = e.BarsSeries;
					int closed = ClosedCount(feed.Spec, e.MaxIndex + 1, s.GetTime);
					if (closed > feed.Rows)
					{
						WriteFeed(feed, closed, s.GetTime, s.GetOpen, s.GetHigh, s.GetLow, s.GetClose, i => (double)s.GetVolume(i));
						wrote = true;
					}
				}
				if (wrote && feed.Spec.Type == BarsPeriodType.Minute && feed.Spec.Value == 1)
					WriteStatus();
			}
			catch (Exception ex)
			{
				Log(string.Format("{0} {1}: update failed {2}", feed.Symbol, feed.Spec.Label, ex.Message));
			}
		}

		private void Flush(object state)
		{
			bool wrote = false;
			List<Feed> snapshot;
			lock (feedsGate)
				snapshot = new List<Feed>(feeds);
			foreach (Feed feed in snapshot)
			{
				try
				{
					lock (feed.Gate)
					{
						Bars b = feed.Bars;
						if (b == null)
							continue;
						int closed = ClosedCount(feed.Spec, b.Count, b.GetTime);
						if (closed > feed.Rows)
						{
							WriteFeed(feed, closed, b.GetTime, b.GetOpen, b.GetHigh, b.GetLow, b.GetClose, i => (double)b.GetVolume(i));
							wrote = true;
						}
					}
				}
				catch (Exception ex)
				{
					Log(string.Format("{0} {1}: flush failed {2}", feed.Symbol, feed.Spec.Label, ex.Message));
				}
			}
			if (wrote)
				WriteStatus();
			Watchdog(snapshot);
		}

		// After sleep or a dropped connection the open requests miss the bars in between and
		// can stay silent for good (2026-12-07: ES came back, MNQ did not). While the market
		// is open, request everything again until the 1m data is current and has no holes.
		private void Watchdog(List<Feed> snapshot)
		{
			try
			{
				DateTime now = DateTime.Now;
				if (!MarketOpen(now) || !IsConnected()
					|| now - lastStart < TimeSpan.FromSeconds(RepairWait[Math.Min(repairs, RepairWait.Length - 1)]))
					return;
				string reason = snapshot.Count == 0 ? "no open requests" : null;
				foreach (Feed feed in snapshot)
				{
					if (reason != null || feed.Spec.Label != "1m")
						continue;
					lock (feed.Gate)
						reason = feed.Bars == null ? "no bars received" : DataProblem(feed.Bars, now);
					if (reason != null)
						reason = feed.Symbol + ": " + reason;
				}
				if (reason == null)
				{
					repairs = 0;
					return;
				}
				repairs++;
				Log(string.Format("{0:HH:mm:ss} {1}, requesting all bars again (attempt {2})", now, reason, repairs));
				Restart();
			}
			catch (Exception ex)
			{
				Log("watchdog failed: " + ex.Message);
			}
		}

		private static string DataProblem(Bars bars, DateTime now)
		{
			int i = bars.Count - 1;
			if (i < 1)
				return "no bars received";
			// 1m bars are stamped with their close time
			if (bars.GetTime(i) < now.AddMinutes(-3))
				return "newest 1m bar is " + bars.GetTime(i).ToString("MM-dd HH:mm");
			for (; i > 0 && bars.GetTime(i) > now.AddHours(-36); i--)
			{
				DateTime before = bars.GetTime(i - 1);
				DateTime open = bars.GetTime(i).AddMinutes(-1);
				if (open - before > TimeSpan.FromMinutes(5) && !IsSessionBreak(before, open))
					return string.Format("hole {0:MM-dd HH:mm} - {1:MM-dd HH:mm}", before, open);
			}
			return null;
		}

		// A normal close ends at the 18:00 open and starts at 17:00, or 13:00 / 13:15 on a short day.
		private static bool IsSessionBreak(DateTime close, DateTime open)
		{
			if (open.Hour != 18 || open.Minute > 3)
				return false;
			double m = close.TimeOfDay.TotalMinutes;
			return (m >= 1017 && m <= 1020) || (m >= 777 && m <= 780) || (m >= 792 && m <= 795);
		}

		// CME equity index hours, New York time, with five minutes of slack after the open
		private static bool MarketOpen(DateTime now)
		{
			double m = now.TimeOfDay.TotalMinutes;
			switch (now.DayOfWeek)
			{
				case DayOfWeek.Saturday: return false;
				case DayOfWeek.Sunday: return m >= 1085;
				case DayOfWeek.Friday: return m < 1020;
				default: return m < 1020 || m >= 1085;
			}
		}

		private static bool IsConnected()
		{
			lock (Connection.Connections)
				foreach (Connection c in Connection.Connections)
					if (c.PriceStatus == ConnectionStatus.Connected)
						return true;
			return false;
		}

		private void Restart()
		{
			lock (restartGate)
			{
				Stop();
				Start();
			}
		}

		// Number of leading bars that have closed by now. Intraday bars carry their close
		// time; a day bar closes at 17:00 on its session date and a week bar on the Friday
		// of its week at 17:00 (CME ETH). Bars are in time order, so scan back from the end.
		private static int ClosedCount(Spec spec, int count, Func<int, DateTime> time)
		{
			DateTime now = DateTime.Now;
			int n = count;
			while (n > 0 && BarClose(spec, time(n - 1)) > now)
				n--;
			return n;
		}

		private static DateTime BarClose(Spec spec, DateTime stamp)
		{
			if (spec.Type == BarsPeriodType.Day)
				return stamp.Date.AddHours(17);
			if (spec.Type == BarsPeriodType.Week)
			{
				DateTime day = stamp.Date;
				int back = ((int)day.DayOfWeek + 6) % 7;
				return day.AddDays(-back + 4).AddHours(17);
			}
			return stamp;
		}

		// Writes bars [0, endExclusive) — the bar at endExclusive is still forming. Takes
		// accessors because the request returns a Bars and update events a BarsSeries.
		private void WriteFeed(Feed feed, int endExclusive, Func<int, DateTime> time, Func<int, double> open,
			Func<int, double> high, Func<int, double> low, Func<int, double> close, Func<int, double> volume)
		{
			string target = Path.Combine(OutDir, feed.Symbol + "_" + feed.Spec.Label + ".csv");
			string tmp = target + ".tmp";
			StringBuilder sb = new StringBuilder(Math.Max(endExclusive, 1) * 64);
			sb.Append("time,open,high,low,close,Volume\n");
			int rows = 0;
			for (int i = 0; i < endExclusive; i++)
			{
				sb.Append(FormatTime(feed.Spec, time(i))).Append(',')
				  .Append(open(i).ToString("R", CultureInfo.InvariantCulture)).Append(',')
				  .Append(high(i).ToString("R", CultureInfo.InvariantCulture)).Append(',')
				  .Append(low(i).ToString("R", CultureInfo.InvariantCulture)).Append(',')
				  .Append(close(i).ToString("R", CultureInfo.InvariantCulture)).Append(',')
				  .Append(volume(i).ToString("0", CultureInfo.InvariantCulture)).Append('\n');
				rows++;
			}
			File.WriteAllText(tmp, sb.ToString(), new UTF8Encoding(false));
			if (File.Exists(target))
				File.Replace(tmp, target, null);
			else
				File.Move(tmp, target);
			feed.LastWrite = DateTime.Now;
			feed.Rows = rows;
		}

		// NinjaTrader stamps intraday bars with their CLOSE time; the pipeline (like
		// TradingView) uses the OPEN time. Day bars carry the session date; week bars are
		// dated by the Monday of their week, as in TradingView's 1W export.
		private static string FormatTime(Spec spec, DateTime stamp)
		{
			if (spec.Type == BarsPeriodType.Day)
				return stamp.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
			if (spec.Type == BarsPeriodType.Week)
			{
				DateTime day = stamp.Date;
				int back = ((int)day.DayOfWeek + 6) % 7;
				return day.AddDays(-back).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
			}
			DateTime open = stamp.AddMinutes(-spec.Value);
			TimeSpan offset = TimeZoneInfo.Local.GetUtcOffset(open);
			return open.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture)
				+ (offset < TimeSpan.Zero ? "-" : "+")
				+ Math.Abs(offset.Hours).ToString("00") + ":" + Math.Abs(offset.Minutes).ToString("00");
		}

		private static Instrument FrontMonth(string root)
		{
			// any listed quarterly contract gives access to the master instrument and its
			// rollover table; GetNextExpiry then names the contract that is current now
			DateTime now = DateTime.Now;
			DateTime month = new DateTime(now.Year, now.Month, 1);
			for (int k = 0; k < 6; k++)
			{
				DateTime m = month.AddMonths(k);
				if (m.Month % 3 != 0)
					continue;
				Instrument probe = Instrument.GetInstrument(root + " " + m.ToString("MM-yy", CultureInfo.InvariantCulture));
				if (probe == null)
					continue;
				DateTime expiry = probe.MasterInstrument.GetNextExpiry(now);
				Instrument front = Instrument.GetInstrument(root + " " + expiry.ToString("MM-yy", CultureInfo.InvariantCulture));
				return front ?? probe;
			}
			return null;
		}

		private void CheckRoll(object state)
		{
			try
			{
				bool rolled = false;
				foreach (string root in Roots)
				{
					Instrument front = FrontMonth(root);
					string current;
					if (front != null && (!contracts.TryGetValue(root, out current) || current != front.FullName))
						rolled = true;
				}
				if (rolled)
				{
					Log("front month changed, restarting bar requests");
					Restart();
				}
			}
			catch (Exception ex)
			{
				Log("roll check failed: " + ex.Message);
			}
		}

		private void Stop()
		{
			lock (feedsGate)
			{
				foreach (Feed feed in feeds)
				{
					try
					{
						feed.Request.Update -= feed.Handler;
						feed.Request.Dispose();
					}
					catch (Exception ex)
					{
						Log("dispose failed: " + ex.Message);
					}
				}
				feeds.Clear();
				contracts.Clear();
			}
		}

		private void WriteStatus()
		{
			try
			{
				StringBuilder sb = new StringBuilder();
				sb.Append("{\n  \"written\": \"").Append(DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture)).Append("\",\n");
				bool connected;
				lock (Connection.Connections)
				{
					connected = false;
					foreach (Connection c in Connection.Connections)
						if (c.Status == ConnectionStatus.Connected)
							connected = true;
				}
				sb.Append("  \"connected\": ").Append(connected ? "true" : "false").Append(",\n");
				sb.Append("  \"contracts\": {");
				bool first = true;
				lock (feedsGate)
				{
					foreach (KeyValuePair<string, string> kv in contracts)
					{
						sb.Append(first ? "" : ", ").Append('"').Append(kv.Key).Append("\": \"").Append(kv.Value).Append('"');
						first = false;
					}
					sb.Append("},\n  \"feeds\": [\n");
					for (int i = 0; i < feeds.Count; i++)
					{
						Feed f = feeds[i];
						sb.Append("    {\"file\": \"").Append(f.Symbol).Append('_').Append(f.Spec.Label)
						  .Append(".csv\", \"rows\": ").Append(f.Rows)
						  .Append(", \"last_write\": \"")
						  .Append(f.LastWrite == DateTime.MinValue ? "" : f.LastWrite.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture))
						  .Append("\"}").Append(i < feeds.Count - 1 ? ",\n" : "\n");
					}
				}
				sb.Append("  ]\n}\n");
				string target = Path.Combine(OutDir, "status.json");
				File.WriteAllText(target + ".tmp", sb.ToString(), new UTF8Encoding(false));
				if (File.Exists(target))
					File.Replace(target + ".tmp", target, null);
				else
					File.Move(target + ".tmp", target);
			}
			catch (Exception ex)
			{
				Log("status write failed: " + ex.Message);
			}
		}

		private static void Log(string message)
		{
			NinjaTrader.Code.Output.Process("[ClaudeBarExporter] " + message, PrintTo.OutputTab1);
		}
	}
}
