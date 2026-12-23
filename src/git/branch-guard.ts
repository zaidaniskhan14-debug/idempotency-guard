import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function runCommand(executable: string, args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string }> {
  const result = await execFileAsync(executable, args, { timeout: timeoutMs, shell: false });
  return { stdout: result.stdout, stderr: result.stderr };
}

export async function assertNotOnProtectedBranch(protectedBranch: string): Promise<void> {
  const { stdout } = await runCommand('git', ['symbolic-ref', '--short', 'HEAD'], 10000);
  const currentBranch = stdout.trim();
  if (currentBranch === protectedBranch) {
    throw new Error(`Operation not allowed on protected branch: ${protectedBranch}`);
  }
}

export async function ensureRemediationBranch(targetBranch: string, protectedBranch: string): Promise<void> {
  const { stdout } = await runCommand('git', ['symbolic-ref', '--short', 'HEAD'], 10000);
  const currentBranch = stdout.trim();

  if (currentBranch === protectedBranch) {
    // Check if targetBranch exists locally or remotely
    try {
      await runCommand('git', ['rev-parse', '--verify', targetBranch], 10000);
      await runCommand('git', ['checkout', targetBranch], 10000);
    } catch {
      await runCommand('git', ['checkout', '-b', targetBranch], 10000);
    }
  } else if (currentBranch !== targetBranch) {
    try {
      await runCommand('git', ['checkout', targetBranch], 10000);
    } catch {
      await runCommand('git', ['checkout', '-b', targetBranch], 10000);
    }
  }
}

export async function rollbackSingleFile(filePath: string): Promise<void> {
  await runCommand('git', ['checkout', '--', filePath], 10000);
}

export async function stageAndCommitSingleFile(filePath: string, message: string): Promise<void> {
  await runCommand('git', ['add', filePath], 10000);
  await runCommand('git', ['commit', '-m', message], 10000);
}
