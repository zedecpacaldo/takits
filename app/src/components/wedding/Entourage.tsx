"use client";

import { PRINCIPAL_SPONSORS } from "@/lib/sponsors";
import { Divider, SubHeading } from "./DetailSection";

interface Group {
  title: string;
  names: string[];
  /** Names (must match an entry in `names`) of persons who have passed away. */
  deceased?: string[];
}

function DeceasedMark() {
  return (
    <span
      role="img"
      aria-label="Deceased"
      className="absolute right-full mr-1.5"
    >
      †
    </span>
  );
}

interface Pair {
  left: Group;
  right: Group;
}

const PARENTS: Pair = {
  left: {
    title: "Parents of the Groom",
    names: ["Sample Parent A", "Sample Parent B"],
    deceased: ["Sample Parent A"],
  },
  right: {
    title: "Parents of the Bride",
    names: ["Sample Parent C", "Sample Parent D"],
  },
};

const PRINCIPAL_SPONSOR_PAIR: Pair = {
  left: { title: "", names: PRINCIPAL_SPONSORS.left },
  right: { title: "", names: PRINCIPAL_SPONSORS.right },
};

const PRINCIPALS: Pair = {
  left: { title: "Best Man", names: ["Sample Best Man"] },
  right: { title: "Maid of Honor", names: ["Sample Maid of Honor"] },
};

const SECONDARY_SPONSORS: Pair = {
  left: { title: "Candle", names: ["Sample Sponsor A", "Sample Sponsor B"] },
  right: { title: "Veil", names: ["Sample Sponsor C", "Sample Sponsor D"] },
};

const CORD: Group = {
  title: "Cord",
  names: ["Sample Sponsor E", "Sample Sponsor F"],
};

const PARTY: Pair = {
  left: { title: "Groomsmen", names: ["Sample Groomsman A", "Sample Groomsman B"] },
  right: {
    title: "Bridesmaids",
    names: ["Sample Bridesmaid A", "Sample Bridesmaid B"],
  },
};

const BEARERS_TOP: Pair = {
  left: { title: "Coin Bearer", names: ["Sample Coin Bearer"] },
  right: { title: "Ring Bearer", names: ["Sample Ring Bearer"] },
};

const BEARERS_BOTTOM: Pair = {
  left: { title: "Bible Bearer", names: ["Sample Bible Bearer"] },
  right: {
    title: "Flower Girls",
    names: ["Sample Flower Girl A", "Sample Flower Girl B", "Sample Flower Girl C"],
  },
};

/** Matches the size of the role labels in `GroupBlock`. */
const SPONSOR_HEADING = "text-xl sm:text-2xl tracking-[0.2em] pl-[0.2em]";

function GroupBlock({ group }: { group: Group }) {
  return (
    <div className="text-center">
      {group.title && (
        <h3 className="font-display italic text-xl sm:text-2xl text-romantic-ink/60 mb-1.5 tracking-[0.12em]">
          {group.title}
        </h3>
      )}
      {group.names.map((name) => (
        <p key={name} className="text-lg sm:text-xl text-romantic-ink">
          <span className="relative inline-block">
            {group.deceased?.includes(name) && <DeceasedMark />}
            {name}
          </span>
        </p>
      ))}
    </div>
  );
}

function PairRow({ pair }: { pair: Pair }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
      <GroupBlock group={pair.left} />
      <GroupBlock group={pair.right} />
    </div>
  );
}

export function Entourage() {
  return (
    <div>
      <PairRow pair={PARENTS} />

      <Divider />
      <SubHeading className={SPONSOR_HEADING}>Principal Sponsors</SubHeading>
      <PairRow pair={PRINCIPAL_SPONSOR_PAIR} />

      <Divider />
      <PairRow pair={PRINCIPALS} />

      <Divider />
      <SubHeading className={SPONSOR_HEADING}>Secondary Sponsors</SubHeading>
      <PairRow pair={SECONDARY_SPONSORS} />
      <div className="mt-6">
        <GroupBlock group={CORD} />
      </div>

      <Divider />
      <PairRow pair={PARTY} />

      <Divider />
      <PairRow pair={BEARERS_TOP} />
      <div className="mt-6">
        <PairRow pair={BEARERS_BOTTOM} />
      </div>
    </div>
  );
}
