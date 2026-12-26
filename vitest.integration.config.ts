import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

/** The files share one set of emulators, so their order is fixed: branchView's first sign-in sets the built-in restaurant up (branchLogo removes it at its end), and the ones that switch the stand-in AI on come after the ones that expect no AI. */
const ORDER = ['branchView', 'functions', 'branchMenu', 'isolation', 'branchLogo'];
const at = (f: TestSpecification) => ORDER.findIndex((n) => f.moduleId.includes(`/${n}.test`));
class InOrder extends BaseSequencer {
  async sort(files: TestSpecification[]) { return [...files].sort((a, b) => at(a) - at(b)); }
}
export default defineConfig({ test: { include: ['tests/integration/**/*.test.ts'], environment: 'node', testTimeout: 60000, hookTimeout: 60000, fileParallelism: false, sequence: { concurrent: false, sequencer: InOrder } } });
