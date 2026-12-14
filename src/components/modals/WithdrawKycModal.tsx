import React, { useState } from 'react';
import { Banknote, CheckCircle2, Clock3, Info, Wallet, X } from 'lucide-react';
import type { DemoBankVerification, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { normalBalance, validAmount } from '../../wallet';
import { MIN_WITHDRAWAL, SAMPLE_ACCOUNTS, matchSampleAccount, type BankForm } from '../../withdrawals';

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
  const [form, setForm] = useState<BankForm>({ ifsc: '', name: '', account: '', email: '' });
  const [selectedAccount, setSelectedAccount] = useState('');
  const fillExample = () => {
    const { ifsc, name, account, email } = SAMPLE_ACCOUNTS['example-1'];
    setForm({ ifsc, name, account, email });
    setMsg('');
  };
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const details = bank ? SAMPLE_ACCOUNTS[bank.sampleAccount] : null;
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
      const ok = verified && selectedAccount === bank?.sampleAccount && amountValid && await onWithdraw(numericAmount);
      if (ok) {
        soundFX.playCoin();
        setAmount('');
        setMsg('Withdrawal request submitted. Processing: 7–14 days.');
      } else {
        soundFX.playLoss();
        setMsg('Unable to submit. Check the bank status and winning balance.');
      }
    } finally { setBusy(false); }
  };

  const submitBank = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const sample = matchSampleAccount(form);
    if (!sample) {
      setMsg('Use the provided fictional bank details. Select Fill sample details to enter them automatically.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const ok = await onBankReview(sample);
      if (ok) {
        soundFX.playCoin();
        setForm({ ifsc: '', name: '', account: '', email: '' });
        setMsg('Bank details submitted. Verification pending: 5–7 days.');
      } else setMsg('Unable to save. Please refresh and retry.');
    } finally { setBusy(false); }
  };

  // Bank details form first. The withdrawal balance and linked account appear only after submission.
  if (!bank) return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Add bank account" className="w-full max-w-[366px] max-h-[92dvh] rounded-lg bg-[#f6f7fa] shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <header className="relative flex items-center justify-between bg-[#191d25] py-3 px-4 text-white">
          <h2 className="text-lg font-bold">Bank Details</h2>
          <button type="button" onClick={onClose} aria-label="Close bank details" className="rounded-full border-2 border-white w-7 h-7 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </header>
        <div className="p-5 space-y-3">
          <div className="rounded-md bg-blue-50 border border-blue-200 text-slate-700 p-2.5 text-xs leading-relaxed flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <p>Demo wallet — simulated verification only. Use fictional details, not your real bank account. No bank transfer will occur.</p>
          </div>
          <button type="button" onClick={fillExample} disabled={busy} className="text-blue-700 text-xs font-semibold underline underline-offset-2">Fill sample details</button>
          <form onSubmit={submitBank} autoComplete="off" className="space-y-3.5">
            {([
              { key: 'ifsc', label: 'IFSC Code', placeholder: 'DEMO0000001' },
              { key: 'name', label: 'Account Holder Name', placeholder: 'Example Beneficiary A' },
              { key: 'account', label: 'Account Number', placeholder: '000000000001' },
              { key: 'email', label: 'Payee Email (optional)', placeholder: 'beneficiary-a@example.invalid' },
            ] as const).map(field => (
              <label key={field.key} className="block text-[14px] font-medium text-slate-800">
                {field.label}
                <div className="mt-1 flex items-center rounded-[6px] border border-slate-400 bg-[#ededed] px-3 h-[44px]">
                  <input type="text" autoComplete="off" inputMode={field.key === 'account' ? 'numeric' : 'text'} placeholder={field.placeholder} value={form[field.key]} maxLength={field.key === 'account' ? 20 : 80} required={field.key !== 'email'} disabled={busy} onChange={e => setForm(previous => ({ ...previous, [field.key]: e.target.value }))} className="min-w-0 flex-1 bg-transparent text-[14px] text-slate-800 placeholder:text-slate-500 focus:outline-none" />
                  <button type="button" aria-label={'Clear ' + field.label} onClick={() => setForm(previous => ({ ...previous, [field.key]: '' }))} disabled={busy} className="w-5 h-5 rounded-full bg-[#a2b2cc] text-white flex items-center justify-center shrink-0"><X className="w-3.5 h-3.5" /></button>
                </div>
              </label>
            ))}
            {msg && <p role="status" className="text-xs text-red-700 bg-red-50 rounded-md p-2">{msg}</p>}
            <button type="submit" disabled={busy} className="w-full h-[46px] rounded-[6px] bg-[#3686f7] hover:bg-[#2574e6] text-white text-[16px] font-medium shadow disabled:opacity-50">{busy ? 'Submitting…' : 'Submit'}</button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Withdrawal" className="w-full max-w-[366px] max-h-[92dvh] rounded-xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#0f5c41] via-[#0a4330] to-[#06291d] shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-[#147451] to-[#0b4b34] border-b border-amber-300/35">
          <h2 className="font-arcade text-[21px] text-[#ffe87a]">WITHDRAW</h2>
          <button type="button" onClick={onClose} aria-label="Close withdrawal" className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] text-[#5e2200] flex items-center justify-center cursor-pointer"><X className="w-5 h-5 stroke-[3]" /></button>
        </div>
        <div className="p-4 space-y-3 text-emerald-100">
          <WalletSummary player={player} />
          <div className="rounded-lg bg-black/35 border border-emerald-300/25 p-2.5 flex items-start gap-2 text-[11px] leading-relaxed">
            <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p><strong className="text-amber-200">Minimum withdrawal {money(MIN_WITHDRAWAL)}</strong><br />Demo wallet: verification and processing are simulated; no real bank transfers. Only game winnings qualify.</p>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/30 p-3 space-y-2">
              <label className="font-bold text-amber-200 text-sm flex items-center gap-2" htmlFor="withdraw-account"><Banknote className="w-4 h-4" /> Select Bank Account</label>
              <select id="withdraw-account" value={selectedAccount} onChange={e => setSelectedAccount(e.target.value)} disabled={busy || !verified} required={verified} className="w-full rounded-lg bg-[#092e25] border border-emerald-400/40 px-3 py-2 text-sm text-white disabled:opacity-60">
                <option value="">Select account</option>
                <option value={bank.sampleAccount}>{details?.bank} · ****{details?.last4}</option>
              </select>
              <dl className="text-xs space-y-1.5">
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Account Holder</dt><dd>{details?.name}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">IFSC</dt><dd>{details?.ifsc}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-emerald-200/80">Account Number</dt><dd>****{details?.last4}</dd></div>
              </dl>
            </div>
            {!verified ? (
              <div role="status" className="rounded-lg border border-amber-400/50 bg-amber-950/60 p-3 space-y-1">
                <div className="flex items-center gap-2 text-amber-200 text-sm font-bold"><Clock3 className="w-5 h-5" /> Bank Verification Pending</div>
                <p className="text-xs">Estimated verification: 5–7 days</p>
                <p className="text-xs">Review due: {date(bank.reviewAt)} IST</p>
                <p className="text-xs text-amber-100/80">Withdrawal is locked until the simulated verification completes.</p>
              </div>
            ) : (
              <>
                <div role="status" className="rounded-lg border border-emerald-400/50 bg-emerald-900/50 p-2.5 flex items-center gap-2 text-emerald-200 text-sm font-bold"><CheckCircle2 className="w-5 h-5 shrink-0" /> Bank Verification Complete</div>
                <label className="block text-xs font-bold">Enter withdrawal amount (₹)
                  <input type="number" inputMode="decimal" min={MIN_WITHDRAWAL} max={player.withdrawableBalance} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} disabled={!enough || busy} placeholder="Minimum ₹5,000" className="mt-1 w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2.5 text-sm text-white font-bold tabular-nums focus:outline-none focus:border-amber-300 disabled:opacity-50" required />
                </label>
                {!enough && <p className="text-xs text-amber-200">Minimum winning balance required: ₹5,000. Bonuses cannot be withdrawn.</p>}
                <p className="text-xs">Estimated processing: 7–14 days.</p>
                <button type="submit" disabled={busy || !amountValid || selectedAccount !== bank.sampleAccount} className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] disabled:opacity-50 disabled:cursor-not-allowed">{busy ? 'SUBMITTING…' : 'SUBMIT WITHDRAWAL'}</button>
              </>
            )}
          </form>
          {msg && <div role="status" className="rounded-lg bg-black/45 border border-amber-300/40 px-3 py-2 text-xs text-amber-200 font-semibold">{msg}</div>}
          {requests.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-bold text-sm text-amber-200">Withdrawal History</h3>
              {requests.map(request => (
                <article key={request.id} className="rounded-lg border border-emerald-300/25 bg-black/30 p-3 space-y-1">
                  <div className="flex justify-between gap-2 text-sm font-bold"><span>{money(request.amount)}</span><span className={request.status === 'pending' ? 'text-amber-200' : 'text-emerald-300'}>{request.status === 'pending' ? 'Pending' : 'Review complete'}</span></div>
                  <p className="text-[11px]">Submitted: {date(request.submittedAt)} IST</p>
                  <p className="text-[11px]">{request.status === 'pending' ? 'Estimated processing: 7–14 days' : 'Simulation complete — no payment sent.'}</p>
                  {request.status === 'pending' && <p className="text-[11px]">Review due: {date(request.reviewAt)} IST</p>}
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
