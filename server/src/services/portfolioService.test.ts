import { describe, it, expect } from 'vitest';

describe('Portfolio Math & Position Calculation Safeguards', () => {
  it('calculates average price and position correctly for buy transactions', () => {
    let quantity = 0;
    let totalInvested = 0;

    // Buy 10 shares @ R$ 10
    const tx1 = { qty: 10, price: 10 };
    totalInvested += tx1.qty * tx1.price;
    quantity += tx1.qty;
    let avgPrice = totalInvested / quantity;

    expect(quantity).toBe(10);
    expect(totalInvested).toBe(100);
    expect(avgPrice).toBe(10);

    // Buy 10 shares @ R$ 20
    const tx2 = { qty: 10, price: 20 };
    totalInvested += tx2.qty * tx2.price;
    quantity += tx2.qty;
    avgPrice = totalInvested / quantity;

    expect(quantity).toBe(20);
    expect(totalInvested).toBe(300);
    expect(avgPrice).toBe(15);
  });

  it('handles sell transactions proportionally and guards against overselling', () => {
    let quantity = 20;
    let totalInvested = 300; // avg price 15

    // Sell 10 shares @ R$ 25
    const sellQty = 10;
    const sellRatio = Math.min(1, sellQty / quantity);
    totalInvested -= totalInvested * sellRatio;
    quantity = Math.max(0, quantity - sellQty);
    const avgPrice = quantity > 0 ? totalInvested / quantity : 0;

    expect(quantity).toBe(10);
    expect(totalInvested).toBe(150);
    expect(avgPrice).toBe(15);

    // Try overselling 20 shares when only 10 are held
    const overSellQty = 20;
    const overSellRatio = Math.min(1, overSellQty / quantity);
    totalInvested -= totalInvested * overSellRatio;
    quantity = Math.max(0, quantity - overSellQty);
    const finalAvgPrice = quantity > 0 ? totalInvested / quantity : 0;

    expect(quantity).toBe(0);
    expect(totalInvested).toBe(0);
    expect(finalAvgPrice).toBe(0);
  });

  it('calculates realized PnL correctly for partial sales and fee deductions', () => {
    let quantity = 0;
    let totalInvested = 0;
    let realizedPnL = 0;

    // Buy 100 shares @ R$ 10 with R$ 5 fees
    const buy1 = { qty: 100, price: 10, fees: 5 };
    totalInvested += buy1.qty * buy1.price + buy1.fees;
    quantity += buy1.qty;
    expect(quantity).toBe(100);
    expect(totalInvested).toBe(1005);
    expect(totalInvested / quantity).toBe(10.05);

    // Partial sell: Sell 40 shares @ R$ 15 with R$ 2 fees
    const sell1 = { qty: 40, price: 15, fees: 2 };
    const netSale1 = sell1.qty * sell1.price - sell1.fees; // 598
    const avgPrice1 = totalInvested / quantity; // 10.05
    const costOfSold1 = sell1.qty * avgPrice1; // 402
    realizedPnL += netSale1 - costOfSold1; // 598 - 402 = 196
    totalInvested -= costOfSold1; // 603
    quantity -= sell1.qty; // 60

    expect(quantity).toBe(60);
    expect(totalInvested).toBe(603);
    expect(realizedPnL).toBe(196);

    // Full sell of remaining 60 shares @ R$ 8 with R$ 3 fees
    const sell2 = { qty: 60, price: 8, fees: 3 };
    const netSale2 = sell2.qty * sell2.price - sell2.fees; // 477
    const avgPrice2 = totalInvested / quantity; // 10.05
    const costOfSold2 = sell2.qty * avgPrice2; // 603
    realizedPnL += netSale2 - costOfSold2; // 477 - 603 = -126
    totalInvested -= costOfSold2;
    quantity -= sell2.qty;

    expect(quantity).toBe(0);
    expect(totalInvested).toBe(0);
    expect(realizedPnL).toBe(70);
  });
});
