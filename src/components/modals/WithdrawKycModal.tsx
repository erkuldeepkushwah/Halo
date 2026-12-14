import React, { useState } from 'react';
import { Banknote, CheckCircle2, Clock3, Info, Wallet, X } from 'lucide-react';
import type { DemoBankVerification, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { normalBalance, validAmount } from '../../wallet';
import { MIN_WITHDRAWAL, SAMPLE_ACCOUNTS } from '../../withdrawals';

interface WithdrawKycModalProps {
  player: PlayerState;
  onClose: () => void;
  onBankReview: (account: DemoBankVerification['sampleAccount']) => Promise<boolean>;
  onWithdraw: (amount: number) => Promise<boolean>;
}
const money = (amount: number) => '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (time: number) => new Date(time).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const WithdrawKycModal: React.FC<WithdrawKycModalProps> = ({ player, onClose, onBankReview, onWithdraw }) => {
  const bank = player.demoBankVerification;
  const verified = bank?.status === 'verified';
  const [sample, setSample] = useState<DemoBankVerification['sampleAccount']>('example-1');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const details = SAMPLE_ACCOUNTS[bank?.sampleAccount ?? sample];
  const numericAmount = Number(amount);
  const enough = player.withdrawableBalance >= MIN_WITHDRAWAL;
  const amountValid = validAmount(numericAmount) && numericAmount >= MIN_WITHDRAWAL && numericAmount <= player.withdrawableBalance;
  const requests = player.demoWithdrawalRequests ?? [];
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setMsg('');
    setBusy(true);
    try {
      const ok = bank ? verified && amountValid && await onWithdraw(numericAmount) : await onBankReview(sample);
      if (ok) {
        soundFX.playCoin();
        setAmount('');
        setMsg(bank ? 'Demo withdrawal request submitted. Processing: 7–14 days.' : 'Demo bank details submitted. Verification pending: 5–7 days.');
      } else {
        soundFX.playLoss();
        setMsg(bank ? 'Unable to submit. Check the bank status and winning balance.' : 'Unable to save. Please refresh and retry.');
      }
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Demo withdrawal" className="w-full max-w-[366px] max-h-[92dvh] rounded-xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#0f5c41] via-[#0a4330] to-[#06291d] shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-[#147451] to-[#0b4b34] border-b border-amber-300/35">
          <h2 className="font-arcade text-[21px] text-[#ffe87a]">WITHDRAW</h2>
          <button type="button" onClick={onClose} aria-label="Close withdrawal" className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] text-[#5e2200] flex items-center justify-center cursor-pointer"><X className="w-5 h-5 stroke-[3]" /></button>
        </div>
        <div className="p-4 space-y-3 text-emerald-100">
          <WalletSummary player={player} />
          <div className="rounded-lg bg-black/35 border border-emerald-300/25 p-2.5 flex items-start gap-2 text-[11px] leading-relaxed">
            <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p><strong className="text-amber-200">Demo only · Minimum {money(MIN_WITHDRAWAL)}</strong><br />Only game winnings qualify. This is a simulation, not real bank verification or a bank transfer. Use fictional bank details only.</p>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/30 p-3 space-y-2">
              <h3 className="font-bold text-amber-200 text-sm flex items-center gap-2"><Banknote className="w-4 h-4" /> Demo bank details</h3>
              {!bank && (
                <label className="block text-xs">Select sample account
                  <select value={sample} onChange={e => setSample(e.target.value as typeof sample)} className="mt-1 w-full rounded-lg bg-[#092e25] border border-emerald-400/40 px-3 py-2 text-sm text-white">
                    <option value="example-1">Example account 1</option><option value="example-2">Example account 2</option>
                  </select>
                </label>
              )}
              <dl className="text-xs space-y-1.5">
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Bank name</dt><dd>{details.bank}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Beneficiary</dt><dd>{details.name}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Sample IFSC</dt><dd>{details.ifsc}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Sample account</dt><dd>****{details.last4}</dd></div>
              </dl>
            </div>
            {!bank ? (
              <button type="submit" disabled={busy} className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] disabled:opacity-50">{busy ? 'SUBMITTING…' : 'SUBMIT BANK DETAILS'}</button>
            ) : !verified ? (
              <div role="status" className="rounded-lg border border-amber-400/50 bg-amber-950/60 p-3 space-y-1">
                <div className="flex items-center gap-2 text-amber-200 text-sm font-bold"><Clock3 className="w-5 h-5" /> Demo Bank Verification Pending</div>
                <p className="text-xs">Estimated verification: 5–7 days</p>
                <p className="text-xs">Demo review due: {date(bank.reviewAt)} IST</p>
                <p className="text-xs text-amber-100/80">Withdrawal is locked until the simulated verification completes.</p>
              </div>
            ) : (
              <>
                <div role="status" className="rounded-lg border border-emerald-400/50 bg-emerald-900/50 p-2.5 flex items-center gap-2 text-emerald-200 text-sm font-bold"><CheckCircle2 className="w-5 h-5 shrink-0" /> Demo Bank Verification Complete</div>
                <label className="block text-xs font-bold">Enter withdrawal amount (₹)
                  <input type="number" inputMode="decimal" min={MIN_WITHDRAWAL} max={player.withdrawableBalance} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} disabled={!enough || busy} placeholder="Minimum ₹5,000" className="mt-1 w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2.5 text-sm text-white font-bold tabular-nums focus:outline-none focus:border-amber-300 disabled:opacity-50" required />
                </label>
                {!enough && <p className="text-xs text-amber-200">Minimum winning balance required: ₹5,000. Bonuses cannot be withdrawn.</p>}
                <p className="text-xs">Demo processing: 7–14 days. No money will be transferred.</p>
                <button type="submit" disabled={busy || !amountValid} className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] disabled:opacity-50 disabled:cursor-not-allowed">{busy ? 'SUBMITTING…' : 'SUBMIT WITHDRAWAL'}</button>
              </>
            )}
          </form>
          {msg && <div role="status" className="rounded-lg bg-black/45 border border-amber-300/40 px-3 py-2 text-xs text-amber-200 font-semibold">{msg}</div>}
          {requests.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-bold text-sm text-amber-200">Withdrawal history (demo)</h3>
              {requests.map(request => (
                <article key={request.id} className="rounded-lg border border-emerald-300/25 bg-black/30 p-3 space-y-1">
                  <div className="flex justify-between gap-2 text-sm font-bold"><span>{money(request.amount)}</span><span className={request.status === 'pending' ? 'text-amber-200' : 'text-emerald-300'}>{request.status === 'pending' ? 'Pending' : 'Demo complete'}</span></div>
                  <p className="text-[11px]">Submitted: {date(request.submittedAt)} IST</p>
                  <p className="text-[11px]">{request.status === 'pending' ? 'Estimated processing: 7–14 days' : 'Simulation complete — no payment sent.'}</p>
                  {request.status === 'pending' && <p className="text-[11px]">Demo review due: {date(request.reviewAt)} IST</p>}
                </article>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

function WalletSummary({ player }: { player: PlayerState }) {
  return (
    <div className="rounded-lg bg-black/35 border border-emerald-300/20 p-3 text-left">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div><div className="text-[11px] text-emerald-200/80">Withdrawable Winning Balance</div><div className="text-[24px] font-black text-[#ffd541] tabular-nums">{money(player.withdrawableBalance)}</div></div>
        <Wallet className="w-8 h-8 text-amber-300 shrink-0" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 text-xs text-emerald-100"><span>Normal / Bonus Balance</span><strong className="tabular-nums">{money(normalBalance(player))}</strong></div>
      <div className="flex items-center justify-between gap-2 pt-1 text-xs text-emerald-100"><span>Total Playable Balance</span><strong className="tabular-nums">{money(player.balance)}</strong></div>
    </div>
  );
}
