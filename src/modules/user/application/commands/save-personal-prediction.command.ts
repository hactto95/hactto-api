export class SavePersonalPredictionCommand {
  constructor(
    public readonly userId: string,
    public readonly episode: number,
    public readonly prediction: number[],
    public readonly isPremium: boolean = false,
    public readonly geometry?: Record<string, any> | null,
    public readonly insight?: Record<string, any> | null,
  ) {}
}
