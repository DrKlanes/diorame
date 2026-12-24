import { clsx, type ClassValue } from "clsx";

// It joins, it does not choose: of two classes for the same property the stylesheet decides which one wins, not the order
// here. What a component needs different goes in its variant or its size (tests/classConflicts.test.ts looks for clashes).
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
