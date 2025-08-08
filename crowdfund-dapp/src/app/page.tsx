"use client";
import { useMemo, useState } from "react";
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, type Abi } from "viem";
import { clsx } from "clsx";
import { Loader2 } from "lucide-react";
import abi from "@/lib/abi/CrowdFund.json";

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}` | undefined;

type CampaignTuple = readonly [
  `0x${string}`,
  string,
  string,
  bigint,
  bigint,
  bigint,
  boolean
];

export default function Home() {
  const { isConnected } = useAccount();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [goalEth, setGoalEth] = useState("");
  const [duration, setDuration] = useState("259200"); // 3 days default
  const { data: hash, writeContract, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const canSubmit = useMemo(() => title && desc && goalEth && Number(duration) >= 3600, [title, desc, goalEth, duration]);

  const onCreate = () => {
    if (!CONTRACT_ADDRESS) return alert("Contract not configured");
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: abi as Abi,
      functionName: "createCampaign",
      args: [title, desc, parseEther(goalEth), BigInt(Number(duration))],
    });
  };

  return (
    <div className="space-y-10">
      <section className="rounded-xl border p-8 bg-gradient-to-br from-indigo-900/40 to-purple-900/30">
        <h1 className="text-3xl font-bold">Web3 Crowdfunding</h1>
        <p className="text-white/70 mt-2">Create campaigns, accept contributions via MetaMask, allow refunds if goal not met, or withdraw when successful.</p>
        <div className="mt-6 grid md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="text-sm">Title</label>
              <input className="w-full mt-1 rounded border bg-black/40 px-3 py-2" value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="Save the Rainforest" />
            </div>
            <div>
              <label className="text-sm">Description</label>
              <textarea className="w-full mt-1 rounded border bg-black/40 px-3 py-2" value={desc} onChange={(e)=>setDesc(e.target.value)} placeholder="Describe your campaign..." rows={4} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm">Goal (ETH)</label>
                <input className="w-full mt-1 rounded border bg-black/40 px-3 py-2" value={goalEth} onChange={(e)=>setGoalEth(e.target.value)} placeholder="1.0" />
              </div>
              <div>
                <label className="text-sm">Duration (seconds)</label>
                <input className="w-full mt-1 rounded border bg-black/40 px-3 py-2" value={duration} onChange={(e)=>setDuration(e.target.value)} />
              </div>
            </div>
            <button
              disabled={!isConnected || !canSubmit || isPending || isConfirming}
              onClick={onCreate}
              className={clsx("inline-flex items-center gap-2 rounded bg-indigo-600 hover:bg-indigo-500 px-4 py-2", (!isConnected || !canSubmit || isPending || isConfirming) && "opacity-50 cursor-not-allowed")}
            >
              {(isPending || isConfirming) && <Loader2 className="animate-spin size-4" />}
              Create Campaign
            </button>
            {isSuccess && <div className="text-green-400">Transaction confirmed.</div>}
          </div>
          <div className="border rounded-xl p-4 bg-black/30">
            <h3 className="font-semibold mb-2">How it works</h3>
            <ul className="list-disc list-inside text-white/80 space-y-1">
              <li>Anyone can create a campaign with a funding goal and deadline.</li>
              <li>Backers contribute ETH via MetaMask until the deadline.</li>
              <li>If the goal is met after deadline, creator withdraws funds.</li>
              <li>If the goal is not met, backers can claim a refund.</li>
            </ul>
          </div>
        </div>
      </section>
      <CampaignList />
    </div>
  );
}

function CampaignList() {
  // For MVP, read nextCampaignId and query each campaign
  const { data: nextId } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: abi as Abi,
    functionName: "nextCampaignId",
  });

  const ids = useMemo(() => {
    const n = typeof nextId === "bigint" ? Number(nextId) : 0;
    return Array.from({ length: n }).map((_, i) => BigInt(i));
  }, [nextId]);

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Trending Campaigns</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {ids.map((id) => (
          <CampaignCard key={id.toString()} id={id} />
        ))}
        {ids.length === 0 && <div className="text-white/60">No campaigns yet. Be the first to create one.</div>}
      </div>
    </section>
  );
}

function CampaignCard({ id }: { id: bigint }) {
  const { data: c } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: abi as Abi,
    functionName: "getCampaign",
    args: [id],
  });

  const { data: hash, writeContract, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  if (!c) return (
    <div className="rounded-lg border p-4 bg-black/30">
      <div className="h-5 w-1/2 bg-white/10 animate-pulse rounded" />
      <div className="mt-2 h-4 w-2/3 bg-white/10 animate-pulse rounded" />
      <div className="mt-4 h-8 w-1/3 bg-white/10 animate-pulse rounded" />
    </div>
  );

  const campaign = c as CampaignTuple;
  const [creator, title, description, goal, deadline, totalContributed] = campaign;
  const now = Math.floor(Date.now() / 1000);
  const ended = now > Number(deadline);
  const goalEth = Number(goal) / 1e18;
  const raisedEth = Number(totalContributed) / 1e18;
  const progress = Math.min(100, Math.floor((raisedEth / Math.max(goalEth, 0.0000001)) * 100));

  return (
    <div className="rounded-lg border p-4 bg-black/30 flex flex-col">
      <div className="text-sm text-white/60">by {shortAddr(creator)}</div>
      <div className="font-semibold text-lg mt-1">{title}</div>
      <div className="text-white/70 line-clamp-3 mt-1">{description}</div>

      <div className="mt-4">
        <div className="h-2 bg-white/10 rounded">
          <div className="h-2 bg-indigo-600 rounded" style={{ width: `${progress}%` }} />
        </div>
        <div className="text-sm text-white/70 mt-1">
          {raisedEth.toFixed(3)} / {goalEth.toFixed(3)} ETH
        </div>
        <div className="text-xs text-white/50">{ended ? "Ended" : `Ends in ${formatTime(Number(deadline) - now)}`}</div>
      </div>

      <ContributeForm
        disabled={ended}
        onContribute={(amountEth) =>
          writeContract({ address: CONTRACT_ADDRESS!, abi: abi as Abi, functionName: "contribute", args: [id], value: parseEther(amountEth) })
        }
        isLoading={isPending || isConfirming}
        success={isSuccess}
      />

      {ended && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            className="rounded border px-3 py-2 hover:bg-white/10"
            onClick={() => writeContract({ address: CONTRACT_ADDRESS!, abi: abi as Abi, functionName: "refund", args: [id] })}
          >
            Claim Refund
          </button>
          <button
            className="rounded border px-3 py-2 hover:bg-white/10"
            onClick={() => writeContract({ address: CONTRACT_ADDRESS!, abi: abi as Abi, functionName: "withdraw", args: [id] })}
          >
            Creator Withdraw
          </button>
        </div>
      )}
    </div>
  );
}

function ContributeForm({ disabled, onContribute, isLoading, success }: { disabled?: boolean; onContribute: (amountEth: string) => void; isLoading: boolean; success: boolean; }) {
  const [amount, setAmount] = useState("");
  return (
    <div className="mt-4">
      <div className="flex gap-2">
        <input
          className="flex-1 rounded border bg-black/40 px-3 py-2"
          placeholder="0.05"
          value={amount}
          onChange={(e)=>setAmount(e.target.value)}
          disabled={disabled || isLoading}
        />
        <button
          className={clsx("rounded bg-green-600 hover:bg-green-500 px-4 py-2", (disabled || isLoading) && "opacity-50 cursor-not-allowed")}
          onClick={() => onContribute(amount)}
          disabled={disabled || isLoading}
        >
          {isLoading ? <Loader2 className="animate-spin size-4" /> : "Contribute"}
        </button>
      </div>
      {success && <div className="text-green-400 text-sm mt-1">Contribution sent.</div>}
    </div>
  );
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}
function formatTime(seconds: number) {
  if (seconds <= 0) return "0s";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
