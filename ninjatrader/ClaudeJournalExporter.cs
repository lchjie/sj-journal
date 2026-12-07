#region Using declarations
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Threading;
using NinjaTrader.Cbi;
#endregion

// Feeds SJ Journal (Documents\sj-journal) from the accounts connected in NinjaTrader.
// Read-only: it listens to executions and account values and never touches orders or positions.
//
// Output folder: Documents\sj-journal-sync
//   executions.csv            every fill seen (append log, the source of truth; NinjaTrader only
//                             exposes the current session, so the log is what keeps history)
//   accounts.csv              NT account -> SJ platform / account / stage / commission. New accounts
//                             are added automatically; edit this file to map them (UTF-8, Excel ok)
//   sj-trades.csv             closed trades in the SJ import template (flat-to-flat per account and
//                             contract, stable id, copy trades share a group)
//   sj-account-snapshot.json  balance / equity / day start for SJ "跟随本机快照" or the sync folder
//   status.json               what the exporter sees, for troubleshooting
namespace NinjaTrader.NinjaScript.AddOns
{
	public class ClaudeJournalExporter : AddOnBase
	{
		private static readonly string OutDir = Path.Combine(
			Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "sj-journal-sync");

		private readonly object gate = new object();
		private readonly Dictionary<string, JournalFill> fills = new Dictionary<string, JournalFill>();
		private readonly HashSet<Account> subscribed = new HashSet<Account>();
		private readonly Dictionary<string, JournalAccountState> states = new Dictionary<string, JournalAccountState>();
		private readonly Dictionary<string, DateTime> graceUntil = new Dictionary<string, DateTime>();
		private readonly Dictionary<string, string> written = new Dictionary<string, string>();
		private Dictionary<string, JournalMapRow> map = new Dictionary<string, JournalMapRow>(StringComparer.OrdinalIgnoreCase);
		private DateTime mapStamp = DateTime.MinValue;
		private bool tradesDirty = true;
		private bool logDirty;
		private DateTime lastStatusWrite = DateTime.MinValue;
		private DateTime settleUntil = DateTime.MinValue;
		private string lastError = "";
		private int exportedTrades;
		private Timer timer;
		private Timer sweep;

		protected override void OnStateChange()
		{
			if (State == State.SetDefaults)
			{
				Name = "ClaudeJournalExporter";
				Description = "Writes closed trades and account values for SJ Journal (read-only).";
			}
			else if (State == State.Active)
			{
				try
				{
					Directory.CreateDirectory(OutDir);
					lock (gate)
					{
						LoadLog();
						LoadState();
					}
					Account.AccountStatusUpdate += OnAccountStatusUpdate;
					SubscribeAll();
				}
				catch (Exception ex)
				{
					Fail("start failed: " + ex.Message);
				}
				timer = new Timer(Tick, null, TimeSpan.FromSeconds(2), TimeSpan.FromSeconds(2));
				// executions that arrive while an account (re)connects are picked up by this sweep
				sweep = new Timer(Sweep, null, TimeSpan.FromSeconds(30), TimeSpan.FromSeconds(30));
			}
			else if (State == State.Terminated)
			{
				if (timer != null)
				{
					timer.Dispose();
					timer = null;
				}
				if (sweep != null)
				{
					sweep.Dispose();
					sweep = null;
				}
				Account.AccountStatusUpdate -= OnAccountStatusUpdate;
				List<Account> list;
				lock (gate)
				{
					list = new List<Account>(subscribed);
					subscribed.Clear();
				}
				foreach (Account a in list)
				{
					a.ExecutionUpdate -= OnExecutionUpdate;
					a.AccountItemUpdate -= OnAccountItemUpdate;
				}
				try
				{
					Tick(null);
				}
				catch (Exception ex)
				{
					Log("final write failed: " + ex.Message);
				}
			}
		}

		// ---------------------------------------------------------------- accounts and events

		private void SubscribeAll()
		{
			List<Account> all;
			lock (Account.All)
				all = new List<Account>(Account.All);
			foreach (Account a in all)
				Subscribe(a);
		}

		private void Subscribe(Account account)
		{
			// replayed fills carry replay times and are not real trades
			if (account == null || account.Provider == Provider.Playback)
				return;
			bool added;
			lock (gate)
				added = subscribed.Add(account);
			if (added)
			{
				lock (gate)
					Hold(account.Name);
				account.ExecutionUpdate += OnExecutionUpdate;
				Scan(account);
				account.AccountItemUpdate += OnAccountItemUpdate;
			}
			else
				Scan(account);
		}

		private void Scan(Account account)
		{
			List<Execution> list;
			lock (account.Executions)
				list = new List<Execution>(account.Executions);
			lock (gate)
				foreach (Execution e in list)
					Ingest(e, Operation.Add);
		}

		// After a (re)connect NinjaTrader loads the session's executions a little later than the
		// account values; the day start is not taken from the balance until this grace has passed.
		private void Hold(string account)
		{
			graceUntil[account] = DateTime.UtcNow.AddSeconds(60);
		}

		private void Sweep(object state)
		{
			try
			{
				SubscribeAll();
			}
			catch (Exception ex)
			{
				Fail("sweep failed: " + ex.Message);
			}
		}

		private void OnAccountStatusUpdate(object sender, AccountStatusEventArgs e)
		{
			try
			{
				if (e.Account == null)
					return;
				lock (gate)
					Hold(e.Account.Name);
				Subscribe(e.Account);
			}
			catch (Exception ex)
			{
				Fail("status update failed: " + ex.Message);
			}
		}

		private void OnExecutionUpdate(object sender, ExecutionEventArgs e)
		{
			try
			{
				lock (gate)
				{
					if (e.Execution != null)
						Ingest(e.Execution, e.Operation);
					else if (e.Operation == Operation.Remove && sender is Account)
						RemoveFill(((Account)sender).Name + "|" + e.ExecutionId);
				}
			}
			catch (Exception ex)
			{
				Fail("execution update failed: " + ex.Message);
			}
		}

		private void OnAccountItemUpdate(object sender, AccountItemEventArgs e)
		{
			if (e.Account == null)
				return;
			if (e.AccountItem != AccountItem.NetLiquidation && e.AccountItem != AccountItem.CashValue
				&& e.AccountItem != AccountItem.UnrealizedProfitLoss)
				return;
			try
			{
				// read NinjaTrader values before taking our own lock
				double cash = e.Account.Get(AccountItem.CashValue, Currency.UsDollar);
				double equity = Equity(e.Account);
				lock (gate)
					Observe(e.Account.Name, cash, equity);
			}
			catch (Exception ex)
			{
				Fail("account update failed: " + ex.Message);
			}
		}

		// ---------------------------------------------------------------- fills

		private void Ingest(Execution e, Operation operation)
		{
			if (e == null || e.Account == null || e.Instrument == null || e.IsSod)
				return;
			if (e.Account.Provider == Provider.Playback)
				return;
			string id = string.IsNullOrEmpty(e.ExecutionId) ? e.Id.ToString(CultureInfo.InvariantCulture) : e.ExecutionId;
			string key = e.Account.Name + "|" + id;
			if (operation == Operation.Remove)
			{
				RemoveFill(key);
				return;
			}
			if (e.MarketPosition == MarketPosition.Flat || e.Quantity <= 0)
				return;
			JournalFill fill = new JournalFill();
			fill.Key = key;
			fill.Account = e.Account.Name;
			fill.Connection = e.Account.Connection != null && e.Account.Connection.Options != null
				? e.Account.Connection.Options.Name : "";
			fill.ExecutionId = id;
			fill.OrderId = e.OrderId ?? "";
			fill.Utc = ToUtc(e.Time);
			fill.Instrument = e.Instrument.FullName;
			fill.Root = e.Instrument.MasterInstrument.Name;
			fill.PointValue = e.Instrument.MasterInstrument.PointValue;
			fill.Signed = e.MarketPosition == MarketPosition.Long ? e.Quantity : -e.Quantity;
			fill.Price = e.Price;
			fill.Cost = Math.Abs(e.Commission) + Math.Abs(e.Fee);
			fill.Seq = e.Id;

			JournalFill prior;
			if (fills.TryGetValue(key, out prior))
			{
				if (prior.SameAs(fill))
					return;
				fills[key] = fill;
				logDirty = true;
			}
			else
			{
				fills[key] = fill;
				AppendLog(fill);
			}
			tradesDirty = true;
		}

		private void RemoveFill(string key)
		{
			if (fills.Remove(key))
			{
				logDirty = true;
				tradesDirty = true;
			}
		}

		private static DateTime ToUtc(DateTime t)
		{
			if (t.Kind == DateTimeKind.Utc)
				return t;
			TimeZoneInfo zone = NinjaTrader.Core.Globals.GeneralOptions != null
				? NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo : null;
			if (zone == null)
				zone = TimeZoneInfo.Local;
			DateTime local = DateTime.SpecifyKind(t, DateTimeKind.Unspecified);
			if (zone.IsInvalidTime(local))
				local = local.AddHours(1);
			return TimeZoneInfo.ConvertTimeToUtc(local, zone);
		}

		private string LogPath { get { return Path.Combine(OutDir, "executions.csv"); } }

		private void LoadLog()
		{
			if (!File.Exists(LogPath))
				return;
			foreach (string line in File.ReadAllLines(LogPath, Encoding.UTF8))
			{
				JournalFill f = JournalFill.Parse(line);
				if (f != null)
					fills[f.Key] = f;
			}
		}

		private void AppendLog(JournalFill fill)
		{
			bool fresh = !File.Exists(LogPath);
			using (StreamWriter w = new StreamWriter(LogPath, true, new UTF8Encoding(false)))
			{
				if (fresh)
					w.Write(JournalFill.Header + "\n");
				w.Write(fill.ToLine() + "\n");
			}
		}

		private void RewriteLog()
		{
			List<JournalFill> list = new List<JournalFill>(fills.Values);
			list.Sort(JournalMath.CompareFills);
			StringBuilder sb = new StringBuilder();
			sb.Append(JournalFill.Header).Append('\n');
			foreach (JournalFill f in list)
				sb.Append(f.ToLine()).Append('\n');
			WriteAtomic(LogPath, sb.ToString(), false);
			logDirty = false;
		}

		// ---------------------------------------------------------------- account values

		// called with our lock held and NinjaTrader values already read
		private void Observe(string account, double cash, double equity)
		{
			DateTime now = DateTime.UtcNow;
			string day = JournalMath.TradingDay(now);
			JournalAccountState s;
			if (!states.TryGetValue(account, out s) || s.Day != day)
			{
				s = new JournalAccountState();
				s.Day = day;
				states[account] = s;
			}
			if (equity != 0 && (double.IsNaN(s.High) || equity > s.High))
				s.High = equity;
			// the day start is the balance seen before this account's first fill of the day;
			// when fills already exist for today (NinjaTrader started late) it stays unknown
			DateTime grace;
			if (double.IsNaN(s.DayStart) && !s.DayStartUnknown && cash != 0
				&& !(graceUntil.TryGetValue(account, out grace) && now < grace))
			{
				if (FilledToday(account, day))
					s.DayStartUnknown = true;
				else
					s.DayStart = cash;
			}
		}

		private bool FilledToday(string account, string day)
		{
			foreach (JournalFill f in fills.Values)
				if (f.Account == account && JournalMath.TradingDay(f.Utc) == day)
					return true;
			return false;
		}

		private static double Equity(Account account)
		{
			double net = account.Get(AccountItem.NetLiquidation, Currency.UsDollar);
			if (net != 0)
				return net;
			return account.Get(AccountItem.CashValue, Currency.UsDollar)
				+ account.Get(AccountItem.UnrealizedProfitLoss, Currency.UsDollar);
		}

		private string StatePath { get { return Path.Combine(OutDir, "state.csv"); } }

		private void LoadState()
		{
			if (!File.Exists(StatePath))
				return;
			string today = JournalMath.TradingDay(DateTime.UtcNow);
			foreach (string line in File.ReadAllLines(StatePath, Encoding.UTF8))
			{
				string[] p = line.Split(',');
				if (p.Length < 4 || p[1] != today)
					continue;
				JournalAccountState s = new JournalAccountState();
				s.Day = p[1];
				s.DayStart = JournalMath.ParseDouble(p[2]);
				s.High = JournalMath.ParseDouble(p[3]);
				states[JournalFill.Unescape(p[0])] = s;
			}
		}

		private void SaveState()
		{
			StringBuilder sb = new StringBuilder();
			foreach (KeyValuePair<string, JournalAccountState> kv in states)
				sb.Append(JournalFill.Escape(kv.Key)).Append(',').Append(kv.Value.Day).Append(',')
				  .Append(JournalMath.Num(kv.Value.DayStart)).Append(',').Append(JournalMath.Num(kv.Value.High)).Append('\n');
			WriteAtomic(StatePath, sb.ToString(), false);
		}

		// ---------------------------------------------------------------- mapping

		private string MapPath { get { return Path.Combine(OutDir, "accounts.csv"); } }

		private void LoadMap()
		{
			if (!File.Exists(MapPath))
				return;
			DateTime stamp = File.GetLastWriteTimeUtc(MapPath);
			if (stamp == mapStamp)
				return;
			Dictionary<string, JournalMapRow> next = new Dictionary<string, JournalMapRow>(StringComparer.OrdinalIgnoreCase);
			byte[] raw = File.ReadAllBytes(MapPath);
			string text = new UTF8Encoding(false).GetString(raw);
			// Excel's plain "CSV" on a Chinese Windows saves GBK, not UTF-8
			if (text.IndexOf('�') >= 0)
				text = Encoding.GetEncoding(936).GetString(raw);
			string[] lines = text.Replace("\r\n", "\n").Split('\n');
			for (int i = 1; i < lines.Length; i++)
			{
				JournalMapRow row = JournalMapRow.Parse(lines[i]);
				if (row != null && !next.ContainsKey(row.NtAccount))
					next[row.NtAccount] = row;
			}
			map = next;
			mapStamp = stamp;
			tradesDirty = true;
			written.Clear();
		}

		// adds a row for every account that is not in accounts.csv yet; existing rows are kept as written
		private void ExtendMap(List<Reading> readings)
		{
			bool changed = false;
			HashSet<string> names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
			foreach (Reading r in readings)
				names.Add(r.Name);
			foreach (JournalFill f in fills.Values)
				names.Add(f.Account);
			foreach (string name in names)
			{
				if (map.ContainsKey(name))
					continue;
				Reading reading = null;
				foreach (Reading r in readings)
					if (r.Name == name)
						reading = r;
				string connection = "";
				bool sim = false;
				if (reading != null)
				{
					connection = reading.Connection;
					sim = reading.Simulator;
				}
				else
				{
					foreach (JournalFill f in fills.Values)
						if (f.Account == name)
							connection = f.Connection;
				}
				map[name] = JournalMapRow.Guess(name, connection, sim);
				changed = true;
			}
			if (!changed && File.Exists(MapPath))
				return;
			List<JournalMapRow> rows = new List<JournalMapRow>(map.Values);
			rows.Sort(delegate(JournalMapRow x, JournalMapRow y) { return string.CompareOrdinal(x.NtAccount, y.NtAccount); });
			StringBuilder sb = new StringBuilder();
			sb.Append(JournalMapRow.Header).Append("\r\n");
			foreach (JournalMapRow r in rows)
				sb.Append(r.ToLine()).Append("\r\n");
			WriteAtomic(MapPath, sb.ToString(), true);
			mapStamp = File.GetLastWriteTimeUtc(MapPath);
		}

		// ---------------------------------------------------------------- writing

		// NinjaTrader values of one account, read outside our lock
		private class Reading
		{
			public Account Account;
			public string Name;
			public string Connection;
			public string Provider;
			public string Status;
			public bool Connected;
			public bool Simulator;
			public double Cash;
			public double Equity;
			public double NetLiquidation;
			public double SodCash;
			public double TrailingMaxDrawdown;
			public double DailyLossLimit;
		}

		private void Tick(object state)
		{
			List<Account> accounts;
			lock (Account.All)
				accounts = new List<Account>(Account.All);
			List<Reading> readings = new List<Reading>();
			foreach (Account a in accounts)
			{
				if (a.Provider == Provider.Playback)
					continue;
				try
				{
					Reading r = new Reading();
					r.Account = a;
					r.Name = a.Name;
					r.Connection = a.Connection != null && a.Connection.Options != null ? a.Connection.Options.Name : "";
					r.Provider = a.Provider.ToString();
					r.Simulator = a.Provider == Provider.Simulator;
					r.Status = a.ConnectionStatus.ToString();
					r.Connected = a.ConnectionStatus == ConnectionStatus.Connected;
					r.Cash = a.Get(AccountItem.CashValue, Currency.UsDollar);
					r.Equity = Equity(a);
					r.NetLiquidation = a.Get(AccountItem.NetLiquidation, Currency.UsDollar);
					r.SodCash = a.Get(AccountItem.SodCashValue, Currency.UsDollar);
					r.TrailingMaxDrawdown = a.Get(AccountItem.TrailingMaxDrawdown, Currency.UsDollar);
					r.DailyLossLimit = a.Get(AccountItem.DailyLossLimit, Currency.UsDollar);
					readings.Add(r);
				}
				catch (Exception ex)
				{
					Fail("reading " + a.Name + " failed: " + ex.Message);
				}
			}
			lock (gate)
			{
				try
				{
					LoadMap();
					ExtendMap(readings);
					if (logDirty)
						RewriteLog();
					DateTime now = DateTime.UtcNow;
					if (tradesDirty || (settleUntil != DateTime.MinValue && now >= settleUntil))
						WriteTrades(now);
					foreach (Reading r in readings)
						if (r.Connected)
							Observe(r.Name, r.Cash, r.Equity);
					WriteSnapshot(readings, now);
					if ((now - lastStatusWrite).TotalSeconds >= 10)
						WriteStatus(readings, now);
				}
				catch (Exception ex)
				{
					Fail("write failed: " + ex.Message);
				}
			}
		}

		private void WriteTrades(DateTime now)
		{
			tradesDirty = false;
			List<JournalTrade> trades = JournalMath.BuildTrades(new List<JournalFill>(fills.Values), map, now, JournalMath.SettleSeconds);
			// trades that closed within the settle window are held back so a copy trade on another
			// account can join the same group before SJ reads the file; re-run when they settle
			settleUntil = JournalMath.NextSettle(new List<JournalFill>(fills.Values), now, JournalMath.SettleSeconds);
			exportedTrades = trades.Count;
			WriteAtomic(Path.Combine(OutDir, "sj-trades.csv"), JournalMath.TradesCsv(trades), true);
		}

		// Rewritten only when a value moved enough to matter (balance by a cent, equity or the day's
		// high by $25, a new day start, an account joining or leaving). Every rewrite carries a new
		// "at" and makes SJ store and redraw, so the file must not change on every tick.
		private void WriteSnapshot(List<Reading> readings, DateTime now)
		{
			List<string> rows = new List<string>();
			bool changed = false;
			HashSet<string> current = new HashSet<string>();
			foreach (Reading r in readings)
			{
				JournalMapRow row;
				if (!map.TryGetValue(r.Name, out row) || !row.Include || !r.Connected || (r.Cash == 0 && r.Equity == 0))
					continue;
				JournalAccountState s;
				states.TryGetValue(r.Name, out s);
				double dayStart = s != null ? s.DayStart : double.NaN;
				double high = s != null ? s.High : double.NaN;
				current.Add(r.Name);
				string prior;
				if (!written.TryGetValue(r.Name, out prior) || Moved(prior, r.Cash, r.Equity, dayStart, high))
				{
					changed = true;
					written[r.Name] = Fingerprint(r.Cash, r.Equity, dayStart, high);
				}
				StringBuilder sb = new StringBuilder();
				sb.Append("    {\"platform\": ").Append(JournalMath.Json(row.Platform))
				  .Append(", \"account\": ").Append(JournalMath.Json(row.Account))
				  .Append(", \"stage\": ").Append(JournalMath.Json(row.Stage))
				  .Append(", \"at\": ").Append(JournalMath.Json(now.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture)))
				  .Append(", \"balance\": ").Append(JournalMath.Money(r.Cash))
				  .Append(", \"equity\": ").Append(JournalMath.Money(r.Equity))
				  // always present: null clears yesterday's value in SJ when today's start is unknown
				  .Append(", \"dayStart\": ").Append(double.IsNaN(dayStart) ? "null" : JournalMath.Money(dayStart));
				if (!double.IsNaN(high))
					sb.Append(", \"observedHigh\": ").Append(JournalMath.Money(high));
				sb.Append("}");
				rows.Add(sb.ToString());
			}
			List<string> gone = new List<string>();
			foreach (string name in written.Keys)
				if (!current.Contains(name))
					gone.Add(name);
			foreach (string name in gone)
			{
				written.Remove(name);
				changed = true;
			}
			string path = Path.Combine(OutDir, "sj-account-snapshot.json");
			if (!changed && File.Exists(path))
				return;
			WriteAtomic(path, "{\n  \"version\": 1,\n  \"source\": \"ClaudeJournalExporter\",\n  \"accounts\": [\n"
				+ string.Join(",\n", rows.ToArray()) + (rows.Count > 0 ? "\n" : "") + "  ]\n}\n", false);
			SaveState();
		}

		private static string Fingerprint(double cash, double equity, double dayStart, double high)
		{
			return string.Join("|", new string[] { JournalMath.Num(cash), JournalMath.Num(equity), JournalMath.Num(dayStart), JournalMath.Num(high) });
		}

		private static bool Moved(string prior, double cash, double equity, double dayStart, double high)
		{
			string[] p = prior.Split('|');
			double c = JournalMath.ParseDouble(p[0]), e = JournalMath.ParseDouble(p[1]);
			double d = JournalMath.ParseDouble(p[2]), h = JournalMath.ParseDouble(p[3]);
			return Math.Abs(cash - c) >= 0.01 || !(Math.Abs(equity - e) < 25)
				|| double.IsNaN(d) != double.IsNaN(dayStart) || (!double.IsNaN(d) && Math.Abs(d - dayStart) >= 0.01)
				|| double.IsNaN(h) != double.IsNaN(high) || (!double.IsNaN(h) && Math.Abs(h - high) >= 25);
		}

		private void WriteStatus(List<Reading> readings, DateTime now)
		{
			lastStatusWrite = now;
			List<string> rows = new List<string>();
			foreach (Reading r in readings)
			{
				JournalMapRow row;
				map.TryGetValue(r.Name, out row);
				rows.Add("    {\"account\": " + JournalMath.Json(r.Name)
					+ ", \"connection\": " + JournalMath.Json(r.Connection)
					+ ", \"provider\": " + JournalMath.Json(r.Provider)
					+ ", \"status\": " + JournalMath.Json(r.Status)
					+ ", \"included\": " + (row != null && row.Include ? "true" : "false")
					+ ", \"cash\": " + JournalMath.Num(r.Cash)
					+ ", \"netLiquidation\": " + JournalMath.Num(r.NetLiquidation)
					+ ", \"sodCash\": " + JournalMath.Num(r.SodCash)
					+ ", \"trailingMaxDrawdown\": " + JournalMath.Num(r.TrailingMaxDrawdown)
					+ ", \"dailyLossLimit\": " + JournalMath.Num(r.DailyLossLimit) + "}");
			}
			WriteAtomic(Path.Combine(OutDir, "status.json"),
				"{\n  \"written\": " + JournalMath.Json(now.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture))
				+ ",\n  \"fills\": " + fills.Count.ToString(CultureInfo.InvariantCulture)
				+ ",\n  \"trades\": " + exportedTrades.ToString(CultureInfo.InvariantCulture)
				+ ",\n  \"lastError\": " + JournalMath.Json(lastError)
				+ ",\n  \"accounts\": [\n" + string.Join(",\n", rows.ToArray()) + "\n  ]\n}\n", false);
		}

		private static void WriteAtomic(string target, string text, bool bom)
		{
			string tmp = target + ".tmp";
			File.WriteAllText(tmp, text, new UTF8Encoding(bom));
			if (File.Exists(target))
				File.Replace(tmp, target, null);
			else
				File.Move(tmp, target);
		}

		private void Fail(string message)
		{
			lastError = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) + " " + message;
			Log(message);
		}

		private static void Log(string message)
		{
			NinjaTrader.Code.Output.Process("[ClaudeJournalExporter] " + message, PrintTo.OutputTab1);
		}
	}

	// ==================================================================== plain data and logic
	// Kept free of NinjaTrader types so the trade building can be tested outside NinjaTrader.

	public class JournalFill
	{
		public const string Header = "key,account,connection,execution_id,order_id,time_utc,instrument,root,point_value,signed_qty,price,cost,seq";
		public string Key;
		public string Account;
		public string Connection;
		public string ExecutionId;
		public string OrderId;
		public DateTime Utc;
		public string Instrument;
		public string Root;
		public double PointValue;
		public int Signed;
		public double Price;
		public double Cost;
		public long Seq;

		public bool SameAs(JournalFill o)
		{
			return o != null && o.Utc == Utc && o.Signed == Signed && o.Price == Price && o.Cost == Cost
				&& o.Instrument == Instrument && o.PointValue == PointValue;
		}

		public string ToLine()
		{
			return string.Join(",", new string[] {
				Escape(Key), Escape(Account), Escape(Connection), Escape(ExecutionId), Escape(OrderId),
				Utc.ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture), Escape(Instrument), Escape(Root),
				JournalMath.Num(PointValue), Signed.ToString(CultureInfo.InvariantCulture), JournalMath.Num(Price),
				JournalMath.Num(Cost), Seq.ToString(CultureInfo.InvariantCulture) });
		}

		public static JournalFill Parse(string line)
		{
			if (string.IsNullOrEmpty(line) || line.StartsWith("key,", StringComparison.Ordinal))
				return null;
			string[] p = line.Split(',');
			if (p.Length < 13)
				return null;
			try
			{
				JournalFill f = new JournalFill();
				f.Key = Unescape(p[0]);
				f.Account = Unescape(p[1]);
				f.Connection = Unescape(p[2]);
				f.ExecutionId = Unescape(p[3]);
				f.OrderId = Unescape(p[4]);
				f.Utc = DateTime.ParseExact(p[5], "yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture,
					DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal);
				f.Instrument = Unescape(p[6]);
				f.Root = Unescape(p[7]);
				f.PointValue = double.Parse(p[8], CultureInfo.InvariantCulture);
				f.Signed = int.Parse(p[9], CultureInfo.InvariantCulture);
				f.Price = double.Parse(p[10], CultureInfo.InvariantCulture);
				f.Cost = double.Parse(p[11], CultureInfo.InvariantCulture);
				f.Seq = long.Parse(p[12], CultureInfo.InvariantCulture);
				return f;
			}
			catch (FormatException)
			{
				return null;
			}
		}

		// the log is a plain comma list: commas and line breaks inside values are percent-encoded
		public static string Escape(string s)
		{
			return (s ?? "").Replace("%", "%25").Replace(",", "%2C").Replace("\n", "%0A").Replace("\r", "%0D");
		}

		public static string Unescape(string s)
		{
			return (s ?? "").Replace("%0D", "\r").Replace("%0A", "\n").Replace("%2C", ",").Replace("%25", "%");
		}
	}

	public class JournalMapRow
	{
		public const string Header = "nt_account,include,platform,account,stage,commission_rt,signal";
		public string NtAccount;
		public bool Include;
		public string Platform;
		public string Account;
		public string Stage;
		public double CommissionRt = double.NaN;
		public string Signal;

		public string ToLine()
		{
			return string.Join(",", new string[] {
				JournalMath.Csv(NtAccount), Include ? "yes" : "no", JournalMath.Csv(Platform), JournalMath.Csv(Account),
				JournalMath.Csv(Stage), double.IsNaN(CommissionRt) ? "" : JournalMath.Num(CommissionRt), JournalMath.Csv(Signal) });
		}

		public static JournalMapRow Parse(string line)
		{
			List<string> p = JournalMath.SplitCsv(line);
			if (p.Count < 5 || p[0].Trim().Length == 0)
				return null;
			JournalMapRow r = new JournalMapRow();
			r.NtAccount = p[0].Trim();
			string inc = p[1].Trim().ToLowerInvariant();
			r.Include = inc == "yes" || inc == "y" || inc == "true" || inc == "1" || inc == "是";
			r.Platform = p[2].Trim().Length > 0 ? p[2].Trim() : "NinjaTrader";
			r.Account = p[3].Trim().Length > 0 ? p[3].Trim() : r.NtAccount;
			string stage = p[4].Trim();
			r.Stage = stage == "Challenge" || stage == "Funded" || stage == "Live" || stage == "Sim" ? stage : "Challenge";
			if (p.Count > 5 && p[5].Trim().Length > 0)
				r.CommissionRt = JournalMath.ParseDouble(p[5].Trim());
			r.Signal = p.Count > 6 && p[6].Trim().Length > 0 ? p[6].Trim() : "未分类";
			return r;
		}

		public static JournalMapRow Guess(string ntAccount, string connection, bool simulator)
		{
			string probe = (ntAccount + " " + connection).ToUpperInvariant();
			JournalMapRow r = new JournalMapRow();
			r.NtAccount = ntAccount;
			r.Account = ntAccount;
			r.Signal = "未分类";
			r.Include = !simulator;
			if (simulator)
				r.Platform = "Sim";
			else if (probe.Contains("FUNDEDNEXT") || probe.StartsWith("FN", StringComparison.Ordinal))
				r.Platform = "FundedNext";
			else if (probe.Contains("TAKEPROFIT") || probe.Contains("TPT"))
				r.Platform = "Take Profit Trader";
			else if (probe.Contains("APEX") || probe.StartsWith("PA-", StringComparison.Ordinal))
				r.Platform = "Apex";
			else if (probe.Contains("TOPSTEP"))
				r.Platform = "Topstep";
			else if (probe.Contains("LUCID"))
				r.Platform = "Lucid Trading";
			else if (probe.Contains("TRADEIFY"))
				r.Platform = "Tradeify";
			else if (probe.Contains("P1"))
				r.Platform = "P1 Futures";
			else
				r.Platform = connection.Length > 0 ? connection : "NinjaTrader";
			if (simulator)
				r.Stage = "Sim";
			else
				r.Stage = LooksFunded(ntAccount) ? "Funded" : "Challenge";
			return r;
		}

		// judged by the account name alone: the connection may be called "fundednext", and
		// "TAKEPROFIT..." itself contains PRO
		private static bool LooksFunded(string ntAccount)
		{
			string name = ntAccount.ToUpperInvariant().Replace("FUNDEDNEXT", "");
			return name.StartsWith("TAKEPROFITPRO", StringComparison.Ordinal) || name.Contains("FUNDED")
				|| name.StartsWith("PA-", StringComparison.Ordinal) || name.StartsWith("PAAPEX", StringComparison.Ordinal);
		}
	}

	public class JournalAccountState
	{
		public string Day;
		public double DayStart = double.NaN;
		public bool DayStartUnknown;
		public double High = double.NaN;
	}

	public class JournalTrade
	{
		public string Id;
		public string Group = "";
		public string Date;
		public string Platform;
		public string Account;
		public string NtAccount;
		public string Stage;
		public string Instrument;
		public string Signal;
		public string Side;
		public int Quantity;
		public double Gross;
		public double Net = double.NaN;
		public double Entry;
		public double Exit;
		public DateTime EntryUtc;
		public DateTime ExitUtc;
		public int FillCount;
	}

	public static class JournalMath
	{
		public const int SettleSeconds = 15;
		public const int CopyWindowSeconds = 5;
		private static TimeZoneInfo eastern;

		public static TimeZoneInfo Eastern
		{
			get
			{
				if (eastern == null)
					eastern = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
				return eastern;
			}
		}

		// CME day: the session that opens at 18:00 ET belongs to the next calendar day
		public static string TradingDay(DateTime utc)
		{
			DateTime et = TimeZoneInfo.ConvertTimeFromUtc(utc, Eastern);
			DateTime day = et.Hour >= 18 ? et.Date.AddDays(1) : et.Date;
			return day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
		}

		public static int CompareFills(JournalFill a, JournalFill b)
		{
			int c = a.Utc.CompareTo(b.Utc);
			if (c != 0)
				return c;
			c = a.Seq.CompareTo(b.Seq);
			return c != 0 ? c : string.CompareOrdinal(a.Key, b.Key);
		}

		// Flat-to-flat round trips per account and contract. A fill that reverses the position
		// closes the trade and opens the next one with the remainder.
		public static List<JournalTrade> BuildTrades(List<JournalFill> all, Dictionary<string, JournalMapRow> map, DateTime now, int settleSeconds)
		{
			all.Sort(CompareFills);
			Dictionary<string, List<JournalFill>> books = new Dictionary<string, List<JournalFill>>();
			foreach (JournalFill f in all)
			{
				string k = f.Account + "|" + f.Instrument;
				List<JournalFill> list;
				if (!books.TryGetValue(k, out list))
					books[k] = list = new List<JournalFill>();
				list.Add(f);
			}
			List<JournalTrade> trades = new List<JournalTrade>();
			foreach (List<JournalFill> book in books.Values)
			{
				JournalMapRow row;
				if (!map.TryGetValue(book[0].Account, out row) || !row.Include)
					continue;
				int pos = 0;
				Open open = null;
				foreach (JournalFill f in book)
				{
					int qty = f.Signed;
					while (qty != 0)
					{
						if (pos == 0)
						{
							open = new Open();
							open.First = f;
							open.Long = qty > 0;
						}
						bool adds = pos == 0 || Math.Sign(qty) == Math.Sign(pos);
						int take = adds ? Math.Abs(qty) : Math.Min(Math.Abs(qty), Math.Abs(pos));
						int part = Math.Sign(qty) * take;
						// cost is split across the pieces of a reversing fill by quantity
						double cost = f.Cost * take / Math.Abs(f.Signed);
						if (adds)
						{
							open.EntryQty += take;
							open.EntryValue += take * f.Price;
						}
						else
						{
							open.ExitQty += take;
							open.ExitValue += take * f.Price;
						}
						open.Cost += cost;
						open.Fills++;
						open.Last = f;
						pos += part;
						qty -= part;
						if (pos == 0)
						{
							if ((now - f.Utc).TotalSeconds >= settleSeconds)
								trades.Add(Close(open, row));
							open = null;
						}
					}
				}
			}
			AssignGroups(trades);
			trades.Sort(delegate(JournalTrade x, JournalTrade y)
			{
				int c = x.ExitUtc.CompareTo(y.ExitUtc);
				return c != 0 ? c : string.CompareOrdinal(x.Id, y.Id);
			});
			return trades;
		}

		private class Open
		{
			public JournalFill First;
			public JournalFill Last;
			public bool Long;
			public int EntryQty;
			public double EntryValue;
			public int ExitQty;
			public double ExitValue;
			public double Cost;
			public int Fills;
		}

		private static JournalTrade Close(Open o, JournalMapRow row)
		{
			JournalTrade t = new JournalTrade();
			t.Id = "nt-" + Slug(o.First.Account) + "-" + Slug(o.First.ExecutionId);
			t.NtAccount = o.First.Account;
			t.Platform = row.Platform;
			t.Account = row.Account;
			t.Stage = row.Stage;
			t.Signal = row.Signal;
			t.Instrument = o.First.Root;
			t.Side = o.Long ? "long" : "short";
			t.Quantity = o.EntryQty;
			t.Entry = o.EntryValue / o.EntryQty;
			t.Exit = o.ExitValue / o.ExitQty;
			t.Gross = Math.Round((o.ExitValue - o.EntryValue) * (o.Long ? 1 : -1) * o.First.PointValue, 2);
			double cost = o.Cost > 0 ? o.Cost : (double.IsNaN(row.CommissionRt) ? double.NaN : row.CommissionRt * o.EntryQty);
			if (!double.IsNaN(cost))
				t.Net = Math.Round(t.Gross - cost, 2);
			t.EntryUtc = o.First.Utc;
			t.ExitUtc = o.Last.Utc;
			t.Date = TradingDay(o.Last.Utc);
			t.FillCount = o.Fills;
			return t;
		}

		// Trades on different accounts of one platform, same contract root and side, entered within
		// a few seconds of each other on the same day are one copied signal.
		private static void AssignGroups(List<JournalTrade> trades)
		{
			List<JournalTrade> order = new List<JournalTrade>(trades);
			order.Sort(delegate(JournalTrade x, JournalTrade y) { return x.EntryUtc.CompareTo(y.EntryUtc); });
			HashSet<JournalTrade> done = new HashSet<JournalTrade>();
			foreach (JournalTrade t in order)
			{
				if (done.Contains(t))
					continue;
				List<JournalTrade> cluster = new List<JournalTrade>();
				cluster.Add(t);
				HashSet<string> seen = new HashSet<string>();
				seen.Add(t.NtAccount);
				foreach (JournalTrade u in order)
				{
					if (done.Contains(u) || u == t || seen.Contains(u.NtAccount))
						continue;
					if ((u.EntryUtc - t.EntryUtc).TotalSeconds > CopyWindowSeconds)
						break;
					if (u.EntryUtc < t.EntryUtc || u.Platform != t.Platform || u.Instrument != t.Instrument
						|| u.Side != t.Side || u.Date != t.Date)
						continue;
					cluster.Add(u);
					seen.Add(u.NtAccount);
				}
				if (cluster.Count < 2)
					continue;
				DateTime et = TimeZoneInfo.ConvertTimeFromUtc(t.EntryUtc, Eastern);
				string group = "nt-" + et.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture) + "-" + t.Instrument + "-" + t.Side;
				foreach (JournalTrade c in cluster)
				{
					c.Group = group;
					done.Add(c);
				}
			}
		}

		// the earliest moment a trade that is still inside the settle window becomes exportable
		public static DateTime NextSettle(List<JournalFill> all, DateTime now, int settleSeconds)
		{
			DateTime next = DateTime.MinValue;
			foreach (JournalFill f in all)
			{
				DateTime due = f.Utc.AddSeconds(settleSeconds);
				if (due > now && (next == DateTime.MinValue || due < next))
					next = due;
			}
			return next;
		}

		public static string TradesCsv(List<JournalTrade> trades)
		{
			StringBuilder sb = new StringBuilder();
			sb.Append("id,group,date,platform,account,stage,instrument,signal,side,quantity,gross,net,entry,exit,note\r\n");
			foreach (JournalTrade t in trades)
			{
				DateTime inEt = TimeZoneInfo.ConvertTimeFromUtc(t.EntryUtc, Eastern);
				DateTime outEt = TimeZoneInfo.ConvertTimeFromUtc(t.ExitUtc, Eastern);
				string note = "NinjaTrader · " + inEt.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + " → "
					+ outEt.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + " ET · " + t.FillCount.ToString(CultureInfo.InvariantCulture) + " 笔成交";
				if (double.IsNaN(t.Net))
					note += " · 未含手续费";
				sb.Append(string.Join(",", new string[] {
					Csv(t.Id), Csv(t.Group), t.Date, Csv(t.Platform), Csv(t.Account), t.Stage, Csv(t.Instrument), Csv(t.Signal),
					t.Side, t.Quantity.ToString(CultureInfo.InvariantCulture), Money(t.Gross),
					double.IsNaN(t.Net) ? "" : Money(t.Net), Money(t.Entry), Money(t.Exit), Csv(note) })).Append("\r\n");
			}
			return sb.ToString();
		}

		public static string Slug(string s)
		{
			StringBuilder sb = new StringBuilder();
			foreach (char c in s ?? "")
				sb.Append(char.IsLetterOrDigit(c) || c == '-' || c == '_' ? c : '_');
			return sb.ToString();
		}

		public static string Money(double v)
		{
			return Math.Round(v, 2).ToString("0.##", CultureInfo.InvariantCulture);
		}

		public static string Num(double v)
		{
			if (double.IsNaN(v) || double.IsInfinity(v))
				return "null";
			return v.ToString("R", CultureInfo.InvariantCulture);
		}

		public static double ParseDouble(string s)
		{
			double v;
			return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : double.NaN;
		}

		// RFC 4180 field, quoted only when needed (SJ's importer and Excel both read this)
		public static string Csv(string s)
		{
			s = s ?? "";
			if (s.IndexOfAny(new char[] { ',', '"', '\r', '\n' }) < 0)
				return s;
			return "\"" + s.Replace("\"", "\"\"") + "\"";
		}

		public static List<string> SplitCsv(string line)
		{
			List<string> result = new List<string>();
			StringBuilder field = new StringBuilder();
			bool quoted = false;
			for (int i = 0; i < line.Length; i++)
			{
				char c = line[i];
				if (quoted)
				{
					if (c == '"' && i + 1 < line.Length && line[i + 1] == '"')
					{
						field.Append('"');
						i++;
					}
					else if (c == '"')
						quoted = false;
					else
						field.Append(c);
				}
				else if (c == ',')
				{
					result.Add(field.ToString());
					field.Length = 0;
				}
				else if (c == '"')
					quoted = true;
				else if (c != '\r' && c != '\n' && c != '﻿')
					field.Append(c);
			}
			result.Add(field.ToString());
			return result;
		}

		public static string Json(string s)
		{
			StringBuilder sb = new StringBuilder("\"");
			foreach (char c in s ?? "")
			{
				if (c == '"' || c == '\\')
					sb.Append('\\').Append(c);
				else if (c < ' ')
					sb.Append("\\u").Append(((int)c).ToString("x4"));
				else
					sb.Append(c);
			}
			return sb.Append('"').ToString();
		}
	}
}
