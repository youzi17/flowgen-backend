import { NodeExecutorFn } from '../types';
import { aiChatExecutor } from '../nodes/ai-chat.executor';
import { conditionExecutor } from '../nodes/condition.executor';
import { dataProcessExecutor } from '../nodes/data-process.executor';
import { endExecutor } from '../nodes/end.executor';
import { startExecutor } from '../nodes/start.executor';
import { textOutputExecutor } from '../nodes/text-output.executor';

export const NODE_EXECUTORS: Record<string, NodeExecutorFn> = {
  start: startExecutor,
  end: endExecutor,
  'ai-chat': aiChatExecutor,
  condition: conditionExecutor,
  'data-process': dataProcessExecutor,
  'text-output': textOutputExecutor,
};
