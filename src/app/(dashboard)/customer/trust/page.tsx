import { PageHeader } from "@/components/PageHeader";

interface TrustSection {
  question: string;
  answer: React.ReactNode;
  lastVerified: string;
}

interface TrustGroup {
  label: string;
  sections: TrustSection[];
}

// Section 52: "Trust should be treated as a product feature, not only
// legal text." Content below is written to match what this build
// genuinely does, module by module — not generic reassurance copy.
// Where a real limitation exists (no formal data-retention policy),
// it's stated plainly rather than smoothed over, matching this
// project's own discipline throughout.
const GROUPS: TrustGroup[] = [
  {
    label: "Before your item ships",
    sections: [
      {
        question: "How are products actually purchased?",
        answer: (
          <>
            <p>
              A real staff member in Japan buys your item after you approve a quotation — nothing is
              purchased automatically or without your confirmation. Quotations come in two forms: an{" "}
              <strong className="text-ink">estimated</strong> quote shows a real low–high range and may
              shift slightly with the final price or exchange rate; a{" "}
              <strong className="text-ink">protected</strong> quote (for an added premium) locks specific
              cost components so they can&apos;t move.
            </p>
            <p className="mt-2">
              Payment always happens through a real checkout you complete yourself. Hanna never stores
              your card and never charges it without you actively confirming that specific purchase.
            </p>
          </>
        ),
        lastVerified: "Module 21, 41",
      },
      {
        question: "How are packages stored once they arrive?",
        answer: (
          <p>
            Every package is logged the moment it&apos;s scanned in — tracking number, arrival time,
            weight, dimensions, and a photograph, matched against what you were expecting. Anything
            unrecognized is flagged for a human to sort out rather than guessed at. You can see this
            record for any of your packages at any time.
          </p>
        ),
        lastVerified: "Module 1, 5",
      },
      {
        question: "What does an inspection actually include?",
        answer: (
          <p>
            There are three real tiers, and you choose per item: a <strong className="text-ink">free</strong>{" "}
            check confirms the package arrived intact; a <strong className="text-ink">detailed</strong>{" "}
            inspection adds a documented checklist and close-up photos; a{" "}
            <strong className="text-ink">premium video</strong> inspection adds a continuous unboxing
            video — real evidence for anything expensive or easy to dispute later.
          </p>
        ),
        lastVerified: "Module 24, 59",
      },
      {
        question: "How are customs descriptions prepared?",
        answer: (
          <p>
            Wherever possible, the description, HS code, and declared value come from a real matched
            product record, not a guess typed in at shipping time. If an item isn&apos;t matched to
            anything in that catalog, it&apos;s flagged for a staff member to fill in manually rather than
            silently invented.
          </p>
        ),
        lastVerified: "Module 8",
      },
    ],
  },
  {
    label: "Money & exchange rates",
    sections: [
      {
        question: "How is my money handled?",
        answer: (
          <p>
            Hanna Wallet never stores a balance as a single number that could drift out of sync — your
            balance is always the live sum of every real transaction on your account (deposits, cashback,
            refunds, spending), so it&apos;s never something that could quietly become wrong. Every entry
            is visible to you in your own ledger.
          </p>
        ),
        lastVerified: "Module 42, 43",
      },
      {
        question: "How is the exchange rate determined?",
        answer: (
          <p>
            When a live rate provider is configured, that real rate is used. If it isn&apos;t reachable,
            the system falls back to a clearly labeled approximate rate rather than pretending precision
            it doesn&apos;t have — every estimate states plainly whether the rate behind it was live or a
            fallback.
          </p>
        ),
        lastVerified: "Module 23",
      },
      {
        question: "What can Hanna guarantee, and what can't it?",
        answer: (
          <p>
            An estimated quotation is a real range, not a promise — the final cost can move with the
            exchange rate or a remeasured shipment. A protected quotation locks the components that can be
            locked (service fee, domestic shipping) for a premium, and states plainly which components
            still vary (customs, exchange rate, international shipping). Nothing is marked guaranteed
            unless it genuinely is.
          </p>
        ),
        lastVerified: "Module 41",
      },
    ],
  },
  {
    label: "If something goes wrong",
    sections: [
      {
        question: "How do claims actually work?",
        answer: (
          <p>
            Every claim has a real type, a deadline, a status you can follow, and — where relevant — an
            evidence checklist specific to that kind of claim, so you know exactly what would strengthen
            it. You see the same timeline of what&apos;s happened that staff see, not a simplified summary.
          </p>
        ),
        lastVerified: "Module 28, 60",
      },
      {
        question: "What happens if something is delayed?",
        answer: (
          <p>
            You&apos;re told which stage is delayed, why, who currently has it, what&apos;s already been
            done about it, and what you can do next — not just a pushed-back date with no explanation.
          </p>
        ),
        lastVerified: "Module 54",
      },
    ],
  },
  {
    label: "Your data",
    sections: [
      {
        question: "How is my data protected?",
        answer: (
          <p>
            Your account data — packages, shipments, payments, messages — is only visible to you and to
            Hanna staff who need it to do their job. Other customers, partners, and creators can never see
            your personal information, even in features built for browsing or referrals; those are
            deliberately designed to show only what&apos;s needed for that feature and nothing more.
          </p>
        ),
        lastVerified: "throughout",
      },
      {
        question: "How long are warehouse images and records kept?",
        answer: (
          <p className="text-vermilion">
            Honestly: there is no formal retention or automatic-deletion policy in place yet. Photos and
            operational records are currently kept indefinitely unless a staff member removes them by
            hand. This is a real, known gap, stated here rather than smoothed over with a made-up number.
          </p>
        ),
        lastVerified: "known gap",
      },
    ],
  },
];

export default function TrustCenterPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Trust Center"
        title="Exactly how Hanna operates"
        description="Trust is a feature here, not just legal text — every answer below reflects what this system actually does, not a general promise."
      />

      <div className="space-y-10">
        {GROUPS.map((group) => (
          <section key={group.label}>
            <h2 className="mb-3 font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              {group.label}
            </h2>
            <div className="space-y-4">
              {group.sections.map((s) => (
                <div key={s.question} className="rounded-lg border border-sand-border bg-white/60 p-5">
                  <div className="mb-2 flex items-start justify-between gap-4">
                    <h3 className="text-sm font-semibold text-ink">{s.question}</h3>
                    <span className="whitespace-nowrap rounded-full bg-sage/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-sage">
                      verified · {s.lastVerified}
                    </span>
                  </div>
                  <div className="text-sm leading-relaxed text-slate-muted">{s.answer}</div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
