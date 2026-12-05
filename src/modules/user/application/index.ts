import { AnalyzePersonalPredictionHandler } from './command-handler/analyze-personal-prediction.handler';
import { GetPersonalPredictionHistoryHandler } from './query-handlers/get-personal-prediction-history.handler';

export const CommandHandlers = [AnalyzePersonalPredictionHandler];

export const QueryHandlers = [GetPersonalPredictionHistoryHandler];
