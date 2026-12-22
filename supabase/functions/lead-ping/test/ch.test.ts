// Companies House parsing: assertion test on 3 real public companies, read only, plus unit checks.
// Run: COMPANIES_HOUSE_API_KEY=... node --test supabase/functions/lead-ping/test/ch.test.ts   (Node 22.6+)
// Expected figures were read by hand from each company's latest filed iXBRL accounts on 20 Dec 2026. A newer filing
// will change them: re-read the filing and update the numbers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chClient, parseIxbrl, ixValue, scoreCandidate, companyFromEmail, officerName, sizeRead, money } from "../ch.ts";
import { ukPhone, okPostcode } from "../handler.ts";

const KEY = process.env.COMPANIES_HOUSE_API_KEY || "";
const ch = chClient(KEY);

test("ixValue reads the iXBRL number formats", () => {
  assert.equal(ixValue("1,234,567", "ixt:numcommadot", "0", ""), 1234567);
  assert.equal(ixValue("1.234,50", "ixt:numcommadecimal", "0", ""), 1234.5);
  assert.equal(ixValue("12", "ixt2:numdotdecimal", "3", "-"), -12000);
  assert.equal(ixValue("-", "ixt:fixed-zero", "0", ""), 0);
  assert.equal(ixValue("<span>4,500</span>", "ixt4:num-dot-decimal", "0", ""), 4500);
});

test("parseIxbrl: latest period, group over company, skips other dimensions", () => {
  const doc = `
  <xbrli:context id="cy"><xbrli:entity/><xbrli:period><xbrli:instant>2025-03-31</xbrli:instant></xbrli:period></xbrli:context>
  <xbrli:context id="py"><xbrli:entity/><xbrli:period><xbrli:instant>2024-03-31</xbrli:instant></xbrli:period></xbrli:context>
  <xbrli:context id="cyg"><xbrli:entity><xbrli:segment><xbrldi:explicitMember dimension="bus:GroupCompanyDataDimension">bus:Consolidated</xbrldi:explicitMember></xbrli:segment></xbrli:entity><xbrli:period><xbrli:instant>2025-03-31</xbrli:instant></xbrli:period></xbrli:context>
  <xbrli:context id="cys"><xbrli:entity><xbrli:segment><xbrldi:explicitMember dimension="core:EquityClassesDimension">core:ShareCapital</xbrldi:explicitMember></xbrli:segment></xbrli:entity><xbrli:period><xbrli:instant>2025-03-31</xbrli:instant></xbrli:period></xbrli:context>
  <ix:nonFraction name="core:NetAssetsLiabilities" contextRef="py" format="ixt:numdotdecimal" scale="0">900</ix:nonFraction>
  <ix:nonFraction name="core:NetAssetsLiabilities" contextRef="cy" format="ixt:numdotdecimal" scale="0">1,000</ix:nonFraction>
  <ix:nonFraction name="core:NetAssetsLiabilities" contextRef="cyg" format="ixt:numdotdecimal" scale="0">5,000</ix:nonFraction>
  <ix:nonFraction name="core:CashBankOnHand" contextRef="cys" format="ixt:numdotdecimal" scale="0">77</ix:nonFraction>
  <ix:nonFraction name="core:CashBankOnHand" contextRef="cy" format="ixt:numdotdecimal" scale="0" sign="-">20</ix:nonFraction>`;
  const f = parseIxbrl(doc);
  assert.equal(f.netAssets, 5000);
  assert.equal(f.cash, -20);
  assert.equal(f.turnover, null);
  assert.equal(f.periodEnd, "2025-03-31");
});

test("helpers", () => {
  assert.equal(ukPhone("07949 088642"), "+447949088642");
  assert.equal(ukPhone("+44 (0)7949 088642"), "+447949088642");
  assert.equal(ukPhone("0044 7949 088642"), "+447949088642");
  assert.equal(ukPhone("12345"), "");
  assert.ok(okPostcode("SL3 9PE") && okPostcode("ec1a1bb") && okPostcode("") && !okPostcode("hello"));
  assert.equal(companyFromEmail("dave@smith-commercials.co.uk"), "smith commercials");
  assert.equal(companyFromEmail("dave@gmail.com"), "");
  assert.equal(officerName("NOBLE, George Roy"), "George Roy Noble");
  assert.equal(money(1022537), "£1.0m");
  assert.equal(money(45210), "£45k");
  assert.equal(money(null), "not in filed accounts");
  assert.ok(scoreCandidate("Smith Ltd", "SL3 9PE", { title: "SMITH LIMITED", address: { postal_code: "SL3 9PE" }, company_status: "active" }) >= 1.5);
  assert.match(sizeRead("micro-entity", { turnover: null, netAssets: 45000, cash: null, employees: 2, profit: null, periodEnd: null, readable: true }, "2015-01-01", new Date("2026-12-20")), /^micro, about £45k net assets, 2 staff, 11 years trading$/);
});

test("real company 1: Grundon Waste Management (group accounts, consolidated figures)", { skip: !KEY }, async () => {
  const r = await ch.lookup("Grundon Waste Management", "OX10 6LX", "");
  assert.equal(r.confident, true);
  const c = r.matches[0];
  assert.equal(c.number, "04245965");
  assert.equal(c.status, "active");
  assert.equal(c.incorporated, "2001-07-04");
  assert.deepEqual(c.sic, ["38110", "38120", "38210", "38220"]);
  assert.equal(c.postcode, "OX10 6LX");
  assert.ok(c.directors.includes("Neil Norman Grundon"));
  assert.equal(c.accountsType, "group");
  assert.equal(c.accountsMadeUpTo, "2025-09-30");
  assert.equal(c.figures.periodEnd, "2025-09-30");
  assert.equal(c.figures.netAssets, 223316230); // consolidated, not the parent's 191,601,099
  assert.equal(c.figures.cash, 5091701);
  assert.equal(c.figures.employees, 850); // filed as 850 with scale -2 by mistake
  assert.equal(c.figures.profit, 23313575);
  assert.equal(c.figures.turnover, null); // turnover is only tagged by segment in this filing
  assert.match(c.sizeRead, /^group \(medium or large\), about £223m net assets, 850 staff, \d+ years trading$/);
});

test("real company 2: Powerday plc (turnover filed)", { skip: !KEY }, async () => {
  const r = await ch.lookup("Powerday", "", "");
  assert.equal(r.confident, true);
  const c = r.matches[0];
  assert.equal(c.number, "01509382");
  assert.equal(c.figures.periodEnd, "2025-07-31");
  assert.equal(c.figures.turnover, 75649549);
  assert.equal(c.figures.netAssets, 97935900);
  assert.equal(c.figures.cash, 35940635);
  assert.equal(c.figures.employees, 306);
  assert.equal(c.figures.profit, 10671370);
  assert.match(c.sizeRead, /about £76m turnover, about £98m net assets, 306 staff/);
});

test("real company 3: A1 Skip Hire Ltd (small, no turnover filed; name clash so not confident)", { skip: !KEY }, async () => {
  const r = await ch.lookup("A1 Skip Hire", "", "");
  assert.equal(r.confident, false);
  assert.equal(r.matches.length, 2);
  const c = r.matches.find((m) => m.number === "04497328")!;
  assert.ok(c, "A1 SKIP HIRE LTD is one of the top 2");
  assert.equal(c.accountsType, "total-exemption-full");
  assert.equal(c.figures.periodEnd, "2025-08-31");
  assert.equal(c.figures.turnover, null);
  assert.equal(c.figures.netAssets, 1022537);
  assert.equal(c.figures.cash, 67788);
  assert.equal(c.figures.employees, 19);
  assert.match(c.sizeRead, /^small, about £1\.0m net assets, 19 staff/);
  // With the postcode it becomes sure.
  const sure = await ch.lookup("A1 Skip Hire", c.postcode, "");
  assert.equal(sure.confident, true);
  assert.equal(sure.matches[0].number, "04497328");
});

test("real company 4: Keltruck (accounts filed as a scan, no figures)", { skip: !KEY }, async () => {
  const c = await ch.company("02880543");
  assert.equal(c.figures.readable, false);
  assert.equal(c.figures.netAssets, null);
  assert.match(c.sizeRead, /scan, figures not readable/);
});
