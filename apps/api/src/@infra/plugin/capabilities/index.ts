/**
 * Single source of truth for the capabilities this plugin offers to Talqui flows. Everything listed
 * here is published in the discovery manifest and reachable at `POST /.talqui/<kind>/<id>/execute`.
 */
import { ICapability } from '../@types/plugin.types';
import { stockCheck } from './StockCheck.capability';

export const capabilities: { chatbotBlocks: ICapability[]; workflowSteps: ICapability[] } = {
  chatbotBlocks: [stockCheck],
  workflowSteps: [stockCheck],
};
