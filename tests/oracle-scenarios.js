// A tool, not a suite: which made-up ledgers and which days oracle-run.mjs checks. For each, the page's Summary figures are compared with the ones
// oracle-lib.js works out on its own, from the rules and not from our code. An ordinary month hides mistakes, so these are the awkward ones: a busy
// first week, a change of habit, a trip, few entries, and figures right on a rule's edge. The ledgers come from oracle-seeds.js.
const NOV = ["2026-11-07", "2026-11-10", "2026-11-14", "2026-11-21"], DEC = ["2026-12-07", "2026-12-10", "2026-12-14", "2026-12-21"];
const SCENARIOS = [
  { name: "s1-real", seed: "seed-live.json", nows: ["2026-11-01"] },
  { name: "s2-usual", seed: "seed-scen-usual.json", nows: [...NOV, "2026-12-02"] },
  { name: "s3-burst", seed: "seed-scen-burst.json", nows: [...NOV, "2026-12-02"] },
  { name: "s4-switch", seed: "seed-scen-switch.json", nows: [...NOV, "2026-12-02"] },
  { name: "s5-travel", seed: "seed-scen-travel.json", nows: [...NOV, "2026-12-02", ...DEC, "2027-01-02"] },
  { name: "s6-sparse", seed: "seed-scen-sparse.json", nows: [...NOV, "2026-12-02", ...DEC, "2027-01-02"] },
  { name: "s7-boundary", seed: "seed-scen-boundary.json", nows: ["2027-12-01"] },
  { name: "s7-boundary2", seed: "seed-scen-boundary2.json", nows: ["2027-12-01"] },
  { name: "s7-boundary3", seed: "seed-scen-boundary3.json", nows: ["2027-12-01"] },
  { name: "s7-boundary4", seed: "seed-scen-boundary4.json", nows: ["2027-12-01"] },
  { name: "s7e-edges", seed: "seed-scen-edges.json", nows: ["2027-12-01"] },
  { name: "s7p-pace1", seed: "seed-scen-pace1.json", nows: ["2026-07-07", "2026-09-07", "2026-11-07"] },
  { name: "s7p-pace2", seed: "seed-scen-pace2.json", nows: ["2026-07-07", "2026-09-07", "2026-11-07"] },
  { name: "s7p-pace3", seed: "seed-scen-pace3.json", nows: ["2026-07-07", "2026-09-07", "2026-11-07"] },
  { name: "s7p-pace4", seed: "seed-scen-pace4.json", nows: ["2026-07-07", "2026-09-07", "2026-11-07"] },
  { name: "s7p-pace5", seed: "seed-scen-pace5.json", nows: ["2026-07-07", "2026-09-07", "2026-11-07"] },
];
module.exports = { SCENARIOS };
