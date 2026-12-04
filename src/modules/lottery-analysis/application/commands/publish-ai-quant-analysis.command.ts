export class PublishAiQuantAnalysisCommand {
  constructor(
    public readonly round?: number,
    public readonly force: boolean = false,
    public readonly modelOverride?: string,
  ) {}
}
