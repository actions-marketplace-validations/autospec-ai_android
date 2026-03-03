import { FrameworkStrategy, TestFramework } from '../../types';
import { MaestroStrategy } from './maestro-strategy';
import { EspressoStrategy } from './espresso-strategy';

export function createFrameworkStrategy(framework: TestFramework): FrameworkStrategy {
  switch (framework) {
    case 'maestro':
      return new MaestroStrategy();
    case 'espresso':
      return new EspressoStrategy();
    default:
      throw new Error(`Unsupported test framework: ${framework}`);
  }
}

export { MaestroStrategy } from './maestro-strategy';
export { EspressoStrategy } from './espresso-strategy';
