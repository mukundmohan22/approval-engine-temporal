export class ExpressionEvaluator {
  evaluateBoolean(expression: string, context: Record<string, unknown>): boolean {
    const keys = Object.keys(context);
    const values = Object.values(context);
    const fn = new Function(...keys, `return (${expression});`);
    return Boolean(fn(...values));
  }
}
