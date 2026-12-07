import { describe, it, expect, vi } from "vitest";
import { performDraw, type DrawParticipant } from "./draw";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeParticipants(
  n: number,
  group?: string
): DrawParticipant[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    constraintGroup: group ?? null,
  }));
}

function isValidDraw(
  participants: DrawParticipant[],
  assignments: ReturnType<typeof performDraw>
) {
  const ids = new Set(participants.map((p) => p.id));

  // Correct count
  expect(assignments).toHaveLength(participants.length);

  const givers = new Set<string>();
  const receivers = new Set<string>();

  for (const { giverId, receiverId } of assignments) {
    // All ids must be valid participants
    expect(ids.has(giverId)).toBe(true);
    expect(ids.has(receiverId)).toBe(true);

    // No self-assignment
    expect(giverId).not.toBe(receiverId);

    // Each person gives and receives exactly once
    expect(givers.has(giverId)).toBe(false);
    expect(receivers.has(receiverId)).toBe(false);
    givers.add(giverId);
    receivers.add(receiverId);
  }

  // Everyone participates
  expect(givers).toEqual(ids);
  expect(receivers).toEqual(ids);
}

// Pretty-print a draw result for readable test output
function printDraw(
  participants: DrawParticipant[],
  assignments: ReturnType<typeof performDraw>,
  label: string
) {
  const nameMap = Object.fromEntries(participants.map((p) => [p.id, p.id]));
  console.log(`\n── ${label} ──`);
  for (const { giverId, receiverId } of assignments) {
    const giver = participants.find((p) => p.id === giverId)!;
    const receiver = participants.find((p) => p.id === receiverId)!;
    const giverGroup = giver.constraintGroup ? ` [${giver.constraintGroup}]` : "";
    const receiverGroup = receiver.constraintGroup
      ? ` [${receiver.constraintGroup}]`
      : "";
    console.log(
      `  ${nameMap[giverId]}${giverGroup}  →  ${nameMap[receiverId]}${receiverGroup}`
    );
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("performDraw", () => {
  it("throws with fewer than 2 participants", () => {
    expect(() => performDraw([])).toThrow();
    expect(() => performDraw([{ id: "p1" }])).toThrow();
  });

  it("works with exactly 2 participants", () => {
    const participants = makeParticipants(2);
    const result = performDraw(participants);
    isValidDraw(participants, result);
  });

  it("never assigns someone to themselves", () => {
    // Run many times to catch random failures
    for (let i = 0; i < 50; i++) {
      const participants = makeParticipants(5);
      const result = performDraw(participants);
      for (const { giverId, receiverId } of result) {
        expect(giverId).not.toBe(receiverId);
      }
    }
  });

  it("produces a valid draw for a typical family size (10 people)", () => {
    const participants = makeParticipants(10);
    const result = performDraw(participants);
    isValidDraw(participants, result);
  });

  it("produces a valid draw for a large group (20 people)", () => {
    const participants = makeParticipants(20);
    const result = performDraw(participants);
    isValidDraw(participants, result);
  });

  it("respects constraint groups — same group never draw each other", () => {
    const participants: DrawParticipant[] = [
      { id: "a1", constraintGroup: "A" },
      { id: "a2", constraintGroup: "A" },
      { id: "b1", constraintGroup: "B" },
      { id: "b2", constraintGroup: "B" },
      { id: "c1", constraintGroup: "C" },
      { id: "c2", constraintGroup: "C" },
    ];

    for (let i = 0; i < 30; i++) {
      const result = performDraw(participants);
      isValidDraw(participants, result);

      for (const { giverId, receiverId } of result) {
        const giver = participants.find((p) => p.id === giverId)!;
        const receiver = participants.find((p) => p.id === receiverId)!;
        if (giver.constraintGroup && receiver.constraintGroup) {
          expect(giver.constraintGroup).not.toBe(receiver.constraintGroup);
        }
      }
    }
  });

  it("works when some participants have no constraint group", () => {
    const participants: DrawParticipant[] = [
      { id: "a1", constraintGroup: "A" },
      { id: "a2", constraintGroup: "A" },
      { id: "b1", constraintGroup: null },
      { id: "b2", constraintGroup: null },
    ];

    const result = performDraw(participants);
    isValidDraw(participants, result);
  });

  it("works when all participants have the same constraint group but it is null", () => {
    const participants = makeParticipants(4);
    const result = performDraw(participants);
    isValidDraw(participants, result);
  });

  it("throws when constraint groups make a valid draw impossible", () => {
    // All 3 in the same group — impossible with 3 people
    const participants: DrawParticipant[] = [
      { id: "a1", constraintGroup: "A" },
      { id: "a2", constraintGroup: "A" },
      { id: "a3", constraintGroup: "A" },
    ];
    expect(() => performDraw(participants)).toThrow();
  });

  it("handles mixed constraint group sizes correctly", () => {
    const participants: DrawParticipant[] = [
      { id: "a1", constraintGroup: "A" },
      { id: "a2", constraintGroup: "A" },
      { id: "a3", constraintGroup: "A" },
      { id: "b1", constraintGroup: "B" },
      { id: "b2", constraintGroup: "B" },
      { id: "c1", constraintGroup: null },
      { id: "c2", constraintGroup: null },
    ];

    for (let i = 0; i < 20; i++) {
      const result = performDraw(participants);
      isValidDraw(participants, result);
    }
  });

  it("is deterministically testable — same participants always yield a valid result", () => {
    const participants: DrawParticipant[] = [
      { id: "alice", constraintGroup: "Smith" },
      { id: "bob", constraintGroup: "Smith" },
      { id: "carol", constraintGroup: "Jones" },
      { id: "dave", constraintGroup: "Jones" },
      { id: "eve", constraintGroup: null },
    ];

    for (let i = 0; i < 100; i++) {
      const result = performDraw(participants);
      isValidDraw(participants, result);
    }
  });
});

// ── Realistic family scenarios ────────────────────────────────────────────────

describe("realistic family draws", () => {
  // Fake family roster modelled on a typical extended family Secret Santa:
  //   Nguyen family  — 4 people (parents + 2 adult kids)
  //   Tremblay family — 3 people (couple + one sibling)
  //   Okafor family   — 3 people (couple + one child)
  //   Singles / partners not yet in a group — 2 people
  // Total: 12 participants

  const family: DrawParticipant[] = [
    { id: "Marie Nguyen",   constraintGroup: "Nguyen"   },
    { id: "Paul Nguyen",    constraintGroup: "Nguyen"   },
    { id: "Sophie Nguyen",  constraintGroup: "Nguyen"   },
    { id: "Lucas Nguyen",   constraintGroup: "Nguyen"   },
    { id: "Claire Tremblay",constraintGroup: "Tremblay" },
    { id: "Marc Tremblay",  constraintGroup: "Tremblay" },
    { id: "Julie Tremblay", constraintGroup: "Tremblay" },
    { id: "Amara Okafor",   constraintGroup: "Okafor"   },
    { id: "Kofi Okafor",    constraintGroup: "Okafor"   },
    { id: "Zara Okafor",    constraintGroup: "Okafor"   },
    { id: "Leo Bernard",    constraintGroup: null        },
    { id: "Nina Côté",      constraintGroup: null        },
  ];

  function checkNoSameFamily(
    participants: DrawParticipant[],
    assignments: ReturnType<typeof performDraw>
  ) {
    for (const { giverId, receiverId } of assignments) {
      const giver    = participants.find((p) => p.id === giverId)!;
      const receiver = participants.find((p) => p.id === receiverId)!;
      if (giver.constraintGroup && receiver.constraintGroup) {
        expect(giver.constraintGroup).not.toBe(receiver.constraintGroup);
      }
    }
  }

  it("always produces a valid draw for the full family roster", () => {
    for (let i = 0; i < 100; i++) {
      const result = performDraw(family);
      isValidDraw(family, result);
      checkNoSameFamily(family, result);
    }
  });

  it("no one from the same family ever draws each other (500 runs)", () => {
    for (let i = 0; i < 500; i++) {
      const result = performDraw(family);
      checkNoSameFamily(family, result);
    }
  });

  it("works when the Nguyen family (4 people) is the largest group", () => {
    // The Nguyen family is the biggest constraint (4/12 people).
    // Each Nguyen must give to someone outside their family.
    for (let i = 0; i < 100; i++) {
      const result = performDraw(family);
      const nguyenIds = family
        .filter((p) => p.constraintGroup === "Nguyen")
        .map((p) => p.id);

      for (const { giverId, receiverId } of result) {
        if (nguyenIds.includes(giverId)) {
          expect(nguyenIds).not.toContain(receiverId);
        }
        if (nguyenIds.includes(receiverId)) {
          expect(nguyenIds).not.toContain(giverId);
        }
      }
    }
  });

  it("still works when one single joins an existing family group", () => {
    // Leo joins Okafor (group becomes 4), Nina stays as a single.
    // Groups: Okafor(4) + Nguyen(4) + Tremblay(3) + Nina(none) = 12 — reliably solvable.
    const modified = family.map((p) =>
      p.id === "Leo Bernard" ? { ...p, constraintGroup: "Okafor" } : p
    );
    for (let i = 0; i < 50; i++) {
      const result = performDraw(modified);
      isValidDraw(modified, result);
      checkNoSameFamily(modified, result);
    }
  });

  it("still works when all 12 are grouped and no group is more than half", () => {
    // Okafor(5) + Nguyen(4) + Tremblay(3) = 12 with no singles.
    // The largest group is under 50%, so a valid circle exists
    // (e.g. O N O T O N O T O N T N) and the rejection sampler finds one.
    const allGrouped = family.map((p) =>
      p.id === "Leo Bernard" || p.id === "Nina Côté"
        ? { ...p, constraintGroup: "Okafor" }
        : p
    );
    for (let i = 0; i < 50; i++) {
      const result = performDraw(allGrouped);
      isValidDraw(allGrouped, result);
      checkNoSameFamily(allGrouped, result);
    }
  });

  it("throws when one family is too large to satisfy constraints", () => {
    // If all 12 are in the same group it's impossible
    const impossible = family.map((p) => ({ ...p, constraintGroup: "Everyone" }));
    expect(() => performDraw(impossible)).toThrow();
  });

  it("prints a sample draw so you can visually verify it", () => {
    // Not a correctness test — just shows readable output in the terminal
    const result = performDraw(family);
    printDraw(family, result, "Sample draw — Christmas 2025");
    isValidDraw(family, result);
    checkNoSameFamily(family, result);
  });

  it("handles a small draw — only one person per family (no constraints fire)", () => {
    const oneEach: DrawParticipant[] = [
      { id: "Marie Nguyen",    constraintGroup: "Nguyen"   },
      { id: "Claire Tremblay", constraintGroup: "Tremblay" },
      { id: "Amara Okafor",    constraintGroup: "Okafor"   },
      { id: "Leo Bernard",     constraintGroup: null        },
    ];
    for (let i = 0; i < 50; i++) {
      const result = performDraw(oneEach);
      isValidDraw(oneEach, result);
    }
  });
});
