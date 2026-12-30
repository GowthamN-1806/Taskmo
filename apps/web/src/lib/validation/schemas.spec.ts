import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ProjectStatus, TaskPriority, TaskStatus } from '@taskflow/shared';
import {
  loginSchema,
  profileSchema,
  projectSchema,
  registerSchema,
  taskSchema,
} from './schemas';

describe('Web validation schemas', () => {
  it('validates login and register schemas including password confirmation', () => {
    assert.equal(
      loginSchema.safeParse({ email: 'demo@taskflow.test', password: 'secret' }).success,
      true,
    );
    assert.equal(
      loginSchema.safeParse({ email: 'not-an-email', password: 'secret' }).success,
      false,
    );
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Alex',
        email: 'alex@taskflow.test',
        password: 'Password123!',
        confirmPassword: 'MismatchPassword!',
      }).success,
      false,
    );
  });

  it('rejects project endDate earlier than startDate', () => {
    const res = projectSchema.safeParse({
      name: 'Schedule Check',
      status: ProjectStatus.IN_PROGRESS,
      startDate: '2027-02-01',
      endDate: '2027-01-01',
    });
    assert.equal(res.success, false);
  });

  it('validates task UUID projectId and shared enums', () => {
    assert.equal(
      taskSchema.safeParse({
        projectId: '11111111-1111-4111-8111-111111111101',
        name: 'Build UI',
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
      }).success,
      true,
    );
    assert.equal(
      taskSchema.safeParse({
        projectId: 'invalid-uuid',
        name: 'Build UI',
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
      }).success,
      false,
    );
  });

  it('validates profile fullName bounds', () => {
    assert.equal(profileSchema.safeParse({ fullName: 'A' }).success, false);
    assert.equal(profileSchema.safeParse({ fullName: 'Alex Rivera' }).success, true);
  });
});
