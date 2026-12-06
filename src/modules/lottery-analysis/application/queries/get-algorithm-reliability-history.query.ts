export class GetAlgorithmReliabilityHistoryQuery {
  constructor(
    public readonly algorithmType: string,
    public readonly limit: number = 20,
  ) {}
}
