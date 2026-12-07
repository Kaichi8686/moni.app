import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SALES_SIM,
  estimateCustomers,
  simulateSales,
  visibleCustomerCount,
} from "@/lib/office/salesSim";

describe("salesSim demand curve", () => {
  it("higher price reduces customers", () => {
    const low = estimateCustomers(SALES_SIM.priceMin, 1000);
    const mid = estimateCustomers(SALES_SIM.priceDefault, 1000);
    const high = estimateCustomers(SALES_SIM.priceMax, 1000);
    assert.ok(low > mid);
    assert.ok(mid > high);
  });

  it("higher ad spend increases customers", () => {
    const none = estimateCustomers(800, 0);
    const mid = estimateCustomers(800, 2500);
    const max = estimateCustomers(800, SALES_SIM.adMax);
    assert.ok(mid > none);
    assert.ok(max > mid);
  });

  it("revenue equals customers × unit price", () => {
    const r = simulateSales({ price: 900, adSpend: 1200 });
    assert.equal(r.revenue, r.customers * r.unitPrice);
    assert.equal(r.unitPrice, 900);
    assert.equal(r.profit, r.revenue - r.adSpend);
    assert.ok(r.feedback.length > 0);
  });

  it("caps visible customers for animation", () => {
    assert.equal(visibleCustomerCount(2), 3);
    assert.equal(visibleCustomerCount(100), 14);
    assert.equal(visibleCustomerCount(10), 10);
  });
});
