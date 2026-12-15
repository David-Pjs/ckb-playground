# Where did my change go? Your first CKB transaction

You have 10,000 CKB. You send Tunde 100. If the transaction is built wrong, Tunde gets his 100 and the other 9,900 goes to a miner as the fee.

In this guide you'll build that mistake, look at it, then fix it with one line. It runs on real testnet data, but **nothing is ever sent** and you never type in a private key.

**Time:** about 10 minutes
**You need:** [Node.js](https://nodejs.org) 22 or newer, and a little JavaScript

## Why this happens

On Ethereum, your account has a balance. Send 100 and the number goes down by 100.

CKB has no balance to edit. Your money sits in **cells**, and a cell works like a banknote. You can't tear 100 off a 10,000 note. You hand over the whole note and get change back.

The difference is that there's no cashier. The transaction has to say "give me my change". If it doesn't, whatever is left over becomes the fee.

```
Without change                    With change

10,000 in                         10,000 in
   ├── 100 to Tunde                  ├── 100 to Tunde
   └── 9,900 fee  ← ouch             ├── 9,899.99999665 back to me
                                     └── 0.00000335 fee
```

## Step 1: Get a testnet address with coins

1. Open [CKB Quest](https://ckb-quest.vercel.app/quest) and connect a wallet. JoyID is the easiest because there's no seed phrase to save.
2. Copy your CKB testnet address. It starts with `ckt1`.
3. Paste it into the [testnet faucet](https://faucet.nervos.org) and claim 10,000 CKB. These are test coins, so they're free and worth nothing.

**You should see** your claim marked `processed` on the faucet page.

> If you use MetaMask, you'll also have an address starting with `0x`. That's your Ethereum one. The faucet needs the `ckt1` one.

## Step 2: Set up the project

```bash
mkdir ckb-change
cd ckb-change
npm init -y
npm install @ckb-ccc/core
```

`@ckb-ccc/core` is CCC, a JavaScript library for building CKB transactions.

## Step 3: Build it wrong, then right

Create a file called `change.mjs` and paste this in:

```js
import { ccc } from "@ckb-ccc/core";

const client = new ccc.ClientPublicTestnet();
const me = await ccc.Address.fromString(process.argv[2], client);
const wallet = new ccc.SignerCkbScriptReadonly(client, me.script);

// A made-up receiver. We never send, so nobody needs to own it.
const tunde = await ccc.Script.fromKnownScript(
  client,
  ccc.KnownScript.Secp256k1Blake160,
  "0x" + "00".repeat(20),
);

const tx = ccc.Transaction.from({
  outputs: [{ lock: tunde, capacity: ccc.fixedPointFrom(100) }],
});

async function show(title) {
  const fee = await tx.getFee(client);
  console.log(`\n${title}`);
  console.log("  going in:", ccc.fixedPointToString(await tx.getInputsCapacity(client)), "CKB");
  tx.outputs.forEach((out) => {
    const who = out.lock.eq(me.script) ? "back to me" : "to Tunde";
    console.log(`  ${who}:`, ccc.fixedPointToString(out.capacity), "CKB");
  });
  console.log("  fee:", ccc.fixedPointToString(fee), "CKB");
}

await tx.completeInputsByCapacity(wallet);
await show("WITHOUT a change cell");

await tx.completeFeeBy(wallet, 1000);
await show("WITH a change cell");

process.exit(0);
```

Run it with your own address:

```bash
node change.mjs ckt1...your address...
```

**You should see** something like this:

```
WITHOUT a change cell
  going in: 10000 CKB
  to Tunde: 100 CKB
  fee: 9900 CKB

WITH a change cell
  going in: 10000 CKB
  to Tunde: 100 CKB
  back to me: 9899.99999665 CKB
  fee: 0.00000335 CKB
```

Look at the first fee. That's the mistake, sitting there as a normal-looking transaction.

## What fixed it

Two lines do the work:

```js
await tx.completeInputsByCapacity(wallet);
await tx.completeFeeBy(wallet, 1000);
```

The first picks enough of your cells to cover Tunde's 100. It doesn't care what's left over.

The second works out a fair fee, then makes a new cell that sends the rest back to you. That's your **change cell**. The `1000` is the fee rate, and it comes to a tiny fraction of one CKB here.

CCC does have your back: if you forget the second line and try to send, it refuses because the fee is far too high. Other tools may not, so get into the habit of checking.

## The one that caught me: 61 CKB

Change has a minimum size. Every cell pays for the space it takes up, and a basic one needs about **61 CKB** just to exist.

So if you put in 130 and send 100, the 30 left over is too small to be a cell on its own. You need another cell to top it up.

I learned this building CKB Quest. The first task was meant to pay people 50 CKB. A 50 CKB cell can't exist, so the payment failed, and my code hid the error. People would have been told they passed and received nothing. I raised the reward to 100.

## If it doesn't work

| You see | What it means |
| --- | --- |
| `Unknown address format undefined` | You ran it without an address. Add yours after `change.mjs`. |
| `Unknown address format 0x...` | That's an Ethereum address. Use the one starting with `ckt1`. |
| `Unknown address format ckt1...` | Part of the address is missing or wrong. Copy it again with the copy button. |
| `Insufficient CKB` | Not enough coins yet. Claim from the faucet, wait a minute, and run it again. |

## Try this next

Change `100` to `9950` and run it again. Before you press Enter, guess what will happen to the 50 left over.

<details>
<summary>Answer</summary>

It stops with `Insufficient CKB, need 12.00000225 extra CKB for the change cell` (your number may differ a little). 50 is too small to be a cell, and there was no other cell to top it up.

</details>

Before you sign any CKB transaction, ask one question: **where is my change?**

---

By David Uhumagho, who built [CKB Quest](https://ckb-quest.vercel.app). Drafted with AI from my CKB Quest work, then tested and edited by me.
