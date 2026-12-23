"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { SubHeading } from "./DetailSection";
import { FloralCorners, FloralDivider } from "./Floral";

interface WeddingGiftProps {
  onNavigate: (page: string) => void;
}

interface GiftAccount {
  id: string;
  bank: string;
  name: string;
  detail: string;
  qr: string;
  file: string;
}

const ACCOUNTS: GiftAccount[] = [
  {
    id: "wallet-a",
    bank: "Sample E-Wallet",
    name: "Sample Name A",
    detail: "+63 900 000 ••••",
    qr: "/images/gift/qr-wallet-a.svg",
    file: "sample-qr-a.svg",
  },
  {
    id: "bank-b",
    bank: "Sample Bank B",
    name: "Sample Name B",
    detail: "••••••••0000",
    qr: "/images/gift/qr-bank-b.svg",
    file: "sample-qr-b.svg",
  },
  {
    id: "bank-c",
    bank: "Sample Bank C",
    name: "Sample Name C",
    detail: "•••••••••••000",
    qr: "/images/gift/qr-bank-c.svg",
    file: "sample-qr-c.svg",
  },
];

export function WeddingGift({ onNavigate }: WeddingGiftProps) {
  return (
    <div data-tone="olive" className="theme-olive relative min-h-dvh overflow-hidden pt-32 pb-40 sm:pt-24 sm:pb-28 px-4">
      <FloralCorners
        specs={[
          { position: "top-right", variant: "branch" },
          { position: "top-left", variant: "drape", bloom: true },
          { position: "bottom-right", variant: "sprig", bloom: true },
        ]}
      />
      <div className="relative z-10 max-w-2xl mx-auto">
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h1 className="font-display text-4xl sm:text-5xl font-medium uppercase tracking-[0.06em] text-romantic-ink mb-4">
            Gift Note
          </h1>
          <FloralDivider className="max-w-xs mx-auto" />
        </motion.header>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-romantic-surface/60 backdrop-blur-sm rounded-2xl p-6 sm:p-10 border border-romantic-blush/30 shadow-sm text-center mb-10"
        >
          <p className="text-romantic-ink/85 leading-relaxed text-balance text-xl">
            In this happiest moment of our lives, your prayers and presence are
            more than enough. But if you feel moved to bless our new beginning,
            a monetary gift would be a treasured way to help us start our life
            together.
          </p>
        </motion.div>

        <motion.section
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="mb-14"
        >
          <header className="text-center mb-6">
            <h2 className="font-display text-3xl font-semibold uppercase tracking-[0.08em] text-romantic-ink">
              With Love
            </h2>
            <p className="mt-2 text-romantic-ink/75 text-balance">
              If you wish to bless us through a cashless method, here are our
              QR codes.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {ACCOUNTS.map((account) => (
              <div
                key={account.id}
                className="bg-romantic-surface/60 backdrop-blur-sm rounded-2xl p-5 border border-romantic-blush/30 shadow-sm flex flex-col items-center text-center"
              >
                <SubHeading className="mb-3">{account.bank}</SubHeading>

                <div className="bg-white rounded-xl p-2 border border-romantic-blush/30 mb-4">
                  <Image
                    src={account.qr}
                    alt={`${account.bank} InstaPay QR code for ${account.name}`}
                    width={240}
                    height={240}
                    className="w-48 h-48 sm:w-full sm:h-auto sm:max-w-[160px]"
                  />
                </div>

                <p className="font-display text-2xl text-romantic-ink">
                  {account.name}
                </p>
                <p className="text-romantic-ink/65 text-base mt-1 tabular-nums">
                  {account.detail}
                </p>

                <a
                  href={account.qr}
                  download={account.file}
                  className="mt-4 text-base text-romantic-gold hover:text-romantic-ink underline underline-offset-4 transition-colors"
                >
                  Save QR code
                </a>
              </div>
            ))}
          </div>

          <p className="text-romantic-ink/65 text-base text-center mt-6 text-balance">
            Whatever you choose to give, we are grateful beyond words.
          </p>
        </motion.section>

        <div className="text-center pt-4">
          <p className="text-romantic-ink/75 mb-6 font-display text-xl">
            Ready to join us?
          </p>
          <HoverBorderGradient
            containerClassName="rounded-full mx-auto"
            className="bg-romantic-ink text-romantic-cream px-8 py-3 text-lg font-medium"
            onClick={() => onNavigate("rsvp")}
          >
            RSVP Now
          </HoverBorderGradient>
        </div>
      </div>
    </div>
  );
}
