/**
 * @see https://www.typescriptlang.org/docs/handbook/unions-and-intersections.html#union-exhaustiveness-checking
 */
export const assertNever = (x: never, message: string = 'Unexpected object'): never => {
  throw new Error(`(assertNever) ${message}: ${JSON.stringify(x)}`);
};
