export interface DrawParticipant {
  id: string;
  constraintGroup?: string | null;
}

export interface Assignment {
  giverId: string;
  receiverId: string;
}

/**
 * Performs a Secret Santa draw using rejection sampling.
 *
 * Rules:
 * - No self-assignment
 * - People in the same constraint group cannot draw each other
 * - Every person gives exactly once and receives exactly once
 *
 * Uses a rotation strategy (shuffle → circular pairing) with up to
 * MAX_ATTEMPTS retries. Throws if no valid assignment is found.
 */
export function performDraw(participants: DrawParticipant[]): Assignment[] {
  if (participants.length < 2) {
    throw new Error("Need at least 2 participants to run a draw.");
  }

  // Tight-but-solvable groupings (e.g. 5/4/3 with no singles) only succeed on
  // ~1.5% of shuffles, so 200 attempts failed ~4.5% of the time. Each attempt
  // is microseconds, so a high cap costs nothing and makes failure negligible.
  const MAX_ATTEMPTS = 5000;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const shuffled = shuffleArray([...participants]);
    const assignments: Assignment[] = [];
    let valid = true;

    for (let i = 0; i < shuffled.length; i++) {
      const giver = shuffled[i];
      const receiver = shuffled[(i + 1) % shuffled.length];

      if (
        giver.constraintGroup &&
        receiver.constraintGroup &&
        giver.constraintGroup === receiver.constraintGroup
      ) {
        valid = false;
        break;
      }

      assignments.push({ giverId: giver.id, receiverId: receiver.id });
    }

    if (valid) return assignments;
  }

  throw new Error(
    "Could not find a valid draw after many attempts. " +
      "Try reducing constraint group sizes or adding more participants."
  );
}

function shuffleArray<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
