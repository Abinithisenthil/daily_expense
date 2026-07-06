import { useState, useMemo, useEffect } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";

// ---------------- config ----------------
const CATS = [
  { key: "food", label: "Food & dining", color: "#7F77DD" },
  { key: "transport", label: "Transport", color: "#1D9E75" },
  { key: "bills", label: "Bills & utilities", color: "#378ADD" },
  { key: "shopping", label: "Shopping", color: "#D85A30" },
  { key: "health", label: "Health", color: "#D4537E" },
  { key: "other", label: "Other", color: "#888780" },
];
const catMap = Object.fromEntries(CATS.map((c) => [c.key, c]));

const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtMoney = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const fmtShort = (n) => {
  if (n >= 1000) return "₹" + (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return "₹" + Math.round(n);
};
const shortDate = (iso) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

function seedData() {
  const out = [];
  const sample = [
    ["food", 240], ["transport", 80], ["food", 150], ["bills", 1200],
    ["shopping", 650], ["food", 320], ["health", 400], ["transport", 60],
    ["food", 180], ["other", 200], ["food", 270], ["bills", 899],
    ["shopping", 1100], ["food", 210], ["transport", 90], ["food", 410],
  ];
  let idx = 0;
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const count = 1 + ((i * 11) % 3);
    for (let c = 0; c < count; c++) {
      const [cat, amt] = sample[idx % sample.length];
      idx++;
      out.push({
        id: `seed-${i}-${c}`,
        date: iso,
        category: cat,
        amount: amt + (((i + c) * 17) % 60),
      });
    }
  }
  return out;
}

const RANGES = [
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
];

export default function ExpenseAnalytics() {
  const [entries, setEntries] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [range, setRange] = useState("7");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("food");

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("expense-analytics-entries", false);
        setEntries(res && res.value ? JSON.parse(res.value) : seedData());
      } catch {
        setEntries(seedData());
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded || entries === null) return;
    window.storage.set("expense-analytics-entries", JSON.stringify(entries), false).catch(() => {});
  }, [entries, loaded]);

  const addQuick = (e) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    setEntries((prev) => [
      { id: `e-${Date.now()}`, date: todayISO(), category, amount: amt },
      ...(prev || []),
    ]);
    setAmount("");
  };

  const days = RANGES.find((r) => r.key === range).days;

  const dateList = useMemo(() => {
    const arr = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(d.toISOString().slice(0, 10));
    }
    return arr;
  }, [days]);

  const byDay = useMemo(() => {
    const map = {};
    dateList.forEach((d) => (map[d] = 0));
    (entries || []).forEach((e) => {
      if (map[e.date] !== undefined) map[e.date] += e.amount;
    });
    return dateList.map((d) => ({ date: d, label: shortDate(d), total: Math.round(map[d]) }));
  }, [entries, dateList]);

  const total = byDay.reduce((s, d) => s + d.total, 0);
  const avg = Math.round(total / days);
  const peakDay = byDay.reduce((a, b) => (b.total > a.total ? b : a), byDay[0] || { total: 0 });

  // compare to previous equal-length period
  const prevTotal = useMemo(() => {
    const arr = [];
    for (let i = days * 2 - 1; i >= days; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(d.toISOString().slice(0, 10));
    }
    const set = new Set(arr);
    return (entries || []).filter((e) => set.has(e.date)).reduce((s, e) => s + e.amount, 0);
  }, [entries, days]);
  const changePct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;

  const byCategory = useMemo(() => {
    const map = {};
    CATS.forEach((c) => (map[c.key] = 0));
    (entries || [])
      .filter((e) => dateList.includes(e.date))
      .forEach((e) => (map[e.category] += e.amount));
    return CATS.map((c) => ({ ...c, value: Math.round(map[c.key]) }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [entries, dateList]);

  const topCategory = byCategory[0];

  if (!loaded) {
    return (
      <div style={{ minHeight: "300px", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-sans)", color: "var(--color-text-secondary)", fontSize: "14px" }}>
        Loading analytics…
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "var(--font-sans)", width: "100%" }}>
      <style>{`
        .ea-tab { cursor: pointer; }
        .ea-bar:hover { opacity: 0.85; }
      `}</style>

      {/* header row: title + range toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "10px" }}>
        <h2 style={{ margin: 0 }}>Spending overview</h2>
        <div style={{ display: "flex", gap: "4px", background: "var(--color-background-secondary)", padding: "3px", borderRadius: "var(--border-radius-md)" }}>
          {RANGES.map((r) => (
            <span
              key={r.key}
              className="ea-tab"
              onClick={() => setRange(r.key)}
              style={{
                fontSize: "13px",
                padding: "5px 12px",
                borderRadius: "6px",
                background: range === r.key ? "var(--color-background-primary)" : "transparent",
                color: range === r.key ? "var(--color-text-primary)" : "var(--color-text-secondary)",
                fontWeight: range === r.key ? 500 : 400,
              }}
            >
              {r.label}
            </span>
          ))}
        </div>
      </div>

      {/* metric cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px", marginBottom: "1.5rem" }}>
        <div style={metricCard}>
          <p style={metricLabel}>Total spent</p>
          <p style={metricValue}>{fmtMoney(total)}</p>
          {changePct !== null && (
            <p style={{ fontSize: "12px", margin: "4px 0 0", color: changePct > 0 ? "var(--color-text-danger)" : "var(--color-text-success)" }}>
              {changePct > 0 ? "+" : ""}{changePct}% vs prior {days}d
            </p>
          )}
        </div>
        <div style={metricCard}>
          <p style={metricLabel}>Daily average</p>
          <p style={metricValue}>{fmtMoney(avg)}</p>
        </div>
        <div style={metricCard}>
          <p style={metricLabel}>Peak day</p>
          <p style={metricValue}>{fmtMoney(peakDay?.total || 0)}</p>
          <p style={{ fontSize: "12px", margin: "4px 0 0", color: "var(--color-text-secondary)" }}>{peakDay?.label}</p>
        </div>
        <div style={metricCard}>
          <p style={metricLabel}>Top category</p>
          <p style={{ ...metricValue, fontSize: "18px" }}>{topCategory ? topCategory.label : "—"}</p>
          {topCategory && (
            <p style={{ fontSize: "12px", margin: "4px 0 0", color: "var(--color-text-secondary)" }}>{fmtMoney(topCategory.value)}</p>
          )}
        </div>
      </div>

      {/* area chart - spending over time */}
      <div style={{ marginBottom: "2rem" }}>
        <p style={sectionLabel}>Spending trend</p>
        <div style={{ position: "relative", width: "100%", height: "220px" }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={byDay} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7F77DD" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#7F77DD" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-border-tertiary)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--color-text-tertiary)" }}
                axisLine={false}
                tickLine={false}
                interval={days > 14 ? 3 : 0}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--color-text-tertiary)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={fmtShort}
                width={48}
              />
              <Tooltip
                formatter={(v) => [fmtMoney(v), "Spent"]}
                contentStyle={{ fontSize: "12px", borderRadius: "8px", border: "0.5px solid #ccc" }}
              />
              <Area type="monotone" dataKey="total" stroke="#534AB7" strokeWidth={2} fill="url(#areaFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* category split: donut + bars */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.3fr)", gap: "24px", marginBottom: "2rem" }}>
        <div>
          <p style={sectionLabel}>By category</p>
          <div style={{ position: "relative", width: "100%", height: "180px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byCategory}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {byCategory.map((c) => (
                    <Cell key={c.key} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [fmtMoney(v), n]} contentStyle={{ fontSize: "12px", borderRadius: "8px" }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", textAlign: "center" }}>
              <div style={{ fontSize: "16px", fontWeight: 500 }}>{fmtShort(total)}</div>
              <div style={{ fontSize: "11px", color: "var(--color-text-tertiary)" }}>total</div>
            </div>
          </div>
        </div>

        <div>
          <p style={sectionLabel}>Breakdown</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {byCategory.map((c) => {
              const pct = total > 0 ? Math.round((c.value / total) * 100) : 0;
              return (
                <div key={c.key}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: c.color, display: "inline-block" }} />
                      {c.label}
                    </span>
                    <span style={{ color: "var(--color-text-secondary)" }}>{fmtMoney(c.value)} · {pct}%</span>
                  </div>
                  <div style={{ height: "6px", background: "var(--color-background-secondary)", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: c.color, borderRadius: "3px" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* quick add */}
      <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", paddingTop: "1.25rem" }}>
        <p style={sectionLabel}>Quick add</p>
        <form onSubmit={addQuick} style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="number"
            step="0.01"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{ flex: "1 1 100px" }}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ flex: "1 1 140px" }}>
            {CATS.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <button type="submit">Add expense</button>
        </form>
      </div>
    </div>
  );
}

// ---------- shared style tokens ----------
const metricCard = {
  background: "var(--color-background-secondary)",
  borderRadius: "var(--border-radius-md)",
  padding: "1rem",
};
const metricLabel = {
  fontSize: "13px",
  color: "var(--color-text-secondary)",
  margin: 0,
};
const metricValue = {
  fontSize: "24px",
  fontWeight: 500,
  margin: "4px 0 0",
};
const sectionLabel = {
  fontSize: "13px",
  fontWeight: 500,
  color: "var(--color-text-secondary)",
  margin: "0 0 0.75rem",
};
