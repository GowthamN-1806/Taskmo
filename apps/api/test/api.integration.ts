import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const PORT = Number(process.env.TEST_API_PORT ?? '4010');
const BASE = `http://localhost:${PORT}/api`;
const apiDir = path.resolve(__dirname, '..');

const prisma = new PrismaClient();
let serverProc: ChildProcess | null = null;
const ephemeralEmails: string[] = [];

async function waitForHealth(timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) {
        return;
      }
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`API did not become healthy within ${timeoutMs}ms`);
}

async function jsonReq<T = any>(
  urlPath: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T; headers: Headers }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${BASE}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let body: T;
  try {
    body = JSON.parse(text) as T;
  } catch {
    body = text as unknown as T;
  }
  return { status: res.status, body, headers: res.headers };
}

before(async () => {
  serverProc = spawn(process.execPath, ['dist/main.js'], {
    cwd: apiDir,
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: 'development',
      CORS_ORIGIN: 'http://localhost:3000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await waitForHealth();
});

after(async () => {
  // Clean up ephemeral test users (cascade deletes their projects, tasks, sessions)
  if (ephemeralEmails.length > 0) {
    await prisma.user.deleteMany({
      where: { email: { in: ephemeralEmails } },
    });
  }
  // Clean up any test sessions created for seeded demo accounts during read-only checks
  await prisma.session.deleteMany({
    where: {
      user: { email: { in: ['demo@taskflow.test', 'teammate@taskflow.test'] } },
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
    },
  });
  await prisma.$disconnect();
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
  }
});

describe('TaskFlow API Integration Tests', () => {
  it('serves healthy API + DB status and Swagger OpenAPI docs', async () => {
    const health = await jsonReq('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);
    assert.equal(health.body.data.database, 'connected');

    const swaggerJson = await jsonReq('/docs-json');
    assert.equal(swaggerJson.status, 200);
    assert.equal(swaggerJson.body.info.title, 'TaskFlow API');
    assert.ok(swaggerJson.body.paths['/api/auth/login']);
    assert.ok(swaggerJson.body.paths['/api/projects']);
    assert.ok(swaggerJson.body.paths['/api/tasks']);
    assert.ok(swaggerJson.body.paths['/api/dashboard']);
  });

  it('handles full auth lifecycle: register, duplicate, login (web & mobile), rotation, reuse detection, logout', async () => {
    const email = `ephemeral-${Date.now()}@taskflow-test.local`;
    ephemeralEmails.push(email);

    // 1. Register as mobile client
    const reg = await jsonReq('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Ephemeral Test User',
        email: `  ${email.toUpperCase()}  `,
        password: 'TestPassword123!',
        clientType: 'mobile',
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.email, email);
    assert.equal('passwordHash' in reg.body.data.user, false);
    assert.ok(reg.body.data.accessToken);
    assert.ok(reg.body.data.refreshToken);

    const firstRefresh = reg.body.data.refreshToken as string;
    const accessToken = reg.body.data.accessToken as string;

    // 2. Duplicate register -> 409
    const dup = await jsonReq('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Duplicate',
        email,
        password: 'TestPassword123!',
      }),
    });
    assert.equal(dup.status, 409);

    // 3. Invalid password -> 401
    const badLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password: 'WrongPassword!',
        clientType: 'mobile',
      }),
    });
    assert.equal(badLogin.status, 401);

    // 4. Web login sets HttpOnly cookie and omits refreshToken from JSON body
    const webLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password: 'TestPassword123!',
        clientType: 'web',
      }),
    });
    assert.equal(webLogin.status, 200);
    assert.equal(webLogin.body.data.refreshToken, undefined);
    const setCookie = webLogin.headers.get('set-cookie') ?? '';
    assert.ok(setCookie.includes('taskflow_refresh_token='));
    assert.ok(setCookie.toLowerCase().includes('httponly'));

    // 5. GET /api/auth/me & PUT /api/users/me
    const me = await jsonReq('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, email);

    const updateProfile = await jsonReq('/users/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ fullName: 'Updated Ephemeral Name' }),
    });
    assert.equal(updateProfile.status, 200);
    assert.equal(updateProfile.body.data.fullName, 'Updated Ephemeral Name');

    // 6. Reject unauthorized field update (email) on PUT /api/users/me
    const badProfile = await jsonReq('/users/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ fullName: 'Ok', email: 'hijack@example.com' }),
    });
    assert.equal(badProfile.status, 400);

    // 7. Refresh token rotation
    const rotated = await jsonReq('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: firstRefresh }),
    });
    assert.equal(rotated.status, 200);
    const secondRefresh = rotated.body.data.refreshToken as string;
    assert.ok(secondRefresh && secondRefresh !== firstRefresh);

    // 8. Reuse detection: replaying firstRefresh must fail (401) and revoke secondRefresh too
    const reuse = await jsonReq('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: firstRefresh }),
    });
    assert.equal(reuse.status, 401);

    const afterReuse = await jsonReq('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: secondRefresh }),
    });
    assert.equal(afterReuse.status, 401);

    // 9. Logout revokes session so refresh fails afterwards
    const freshLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password: 'TestPassword123!',
        clientType: 'mobile',
      }),
    });
    const activeRefresh = freshLogin.body.data.refreshToken as string;
    const logout = await jsonReq('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: activeRefresh }),
    });
    assert.equal(logout.status, 200);

    const refreshAfterLogout = await jsonReq('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: activeRefresh }),
    });
    assert.equal(refreshAfterLogout.status, 401);
  });

  it('supports full Project & Task CRUD, filtering, sorting, pagination, and rejects invalid input', async () => {
    const email = `ephemeral-crud-${Date.now()}@taskflow-test.local`;
    ephemeralEmails.push(email);

    const reg = await jsonReq('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'CRUD User',
        email,
        password: 'TestPassword123!',
        clientType: 'mobile',
      }),
    });
    const token = reg.body.data.accessToken as string;
    const auth = { Authorization: `Bearer ${token}` };

    // Invalid project date range -> 400
    const badDate = await jsonReq('/projects', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Bad Dates',
        startDate: '2027-02-01',
        endDate: '2027-01-01',
      }),
    });
    assert.equal(badDate.status, 400);

    // Reject client-supplied userId -> 400 (forbidNonWhitelisted)
    const injectedUser = await jsonReq('/projects', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Injected',
        userId: '00000000-0000-0000-0000-000000000000',
      }),
    });
    assert.equal(injectedUser.status, 400);

    // Create project
    const createdProj = await jsonReq('/projects', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        name: 'Alpha Launch',
        description: 'Integration test project',
        status: 'IN_PROGRESS',
        startDate: '2026-12-01',
        endDate: '2027-01-31',
      }),
    });
    assert.equal(createdProj.status, 201);
    const projectId = createdProj.body.data.id as string;

    // Create task
    const createdTask = await jsonReq('/tasks', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        projectId,
        name: 'Design API contract',
        priority: 'HIGH',
        status: 'PENDING',
        dueDate: '2027-01-10',
      }),
    });
    assert.equal(createdTask.status, 201);
    const taskId = createdTask.body.data.id as string;

    // Mark task completed
    const updatedTask = await jsonReq(`/tasks/${taskId}`, {
      method: 'PUT',
      headers: auth,
      body: JSON.stringify({ status: 'COMPLETED' }),
    });
    assert.equal(updatedTask.status, 200);
    assert.equal(updatedTask.body.data.status, 'COMPLETED');

    // Filter + search + pagination
    const filteredTasks = await jsonReq(
      '/tasks?search=design&status=COMPLETED&priority=HIGH&page=1&limit=5&sortBy=dueDate&order=asc',
      { headers: auth },
    );
    assert.equal(filteredTasks.status, 200);
    assert.equal(filteredTasks.body.data.items.length, 1);
    assert.equal(filteredTasks.body.data.meta.total, 1);

    const filteredProjects = await jsonReq(
      '/projects?search=alpha&status=IN_PROGRESS&page=1&limit=5&sortBy=name&order=asc',
      { headers: auth },
    );
    assert.equal(filteredProjects.status, 200);
    assert.equal(filteredProjects.body.data.items.length, 1);
    assert.equal(filteredProjects.body.data.items[0].taskCount, 1);
    assert.equal(filteredProjects.body.data.items[0].completedTaskCount, 1);

    // Dashboard stats match
    const dashboard = await jsonReq('/dashboard', { headers: auth });
    assert.equal(dashboard.status, 200);
    assert.deepEqual(dashboard.body.data, {
      totalProjects: 1,
      inProgressProjects: 1,
      totalTasks: 1,
      completedTasks: 1,
      pendingTasks: 0,
      inProgressTasks: 0,
    });

    // Delete task & project
    assert.equal(
      (await jsonReq(`/tasks/${taskId}`, { method: 'DELETE', headers: auth })).status,
      200,
    );
    assert.equal(
      (await jsonReq(`/projects/${projectId}`, { method: 'DELETE', headers: auth })).status,
      200,
    );
  });

  it('enforces strict user ownership isolation between seeded demo users (read-only checks)', async () => {
    const userALogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'demo@taskflow.test',
        password: 'DemoPass123!',
        clientType: 'mobile',
      }),
    });
    const userBLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'teammate@taskflow.test',
        password: 'SecondPass123!',
        clientType: 'mobile',
      }),
    });
    assert.equal(userALogin.status, 200);
    assert.equal(userBLogin.status, 200);

    const authA = { Authorization: `Bearer ${userALogin.body.data.accessToken}` };
    const authB = { Authorization: `Bearer ${userBLogin.body.data.accessToken}` };

    const projectsB = await jsonReq('/projects', { headers: authB });
    const tasksB = await jsonReq('/tasks', { headers: authB });
    const projectBId = projectsB.body.data.items[0].id as string;
    const taskBId = tasksB.body.data.items[0].id as string;

    // User A cannot read, update, or delete User B's project or task
    assert.equal((await jsonReq(`/projects/${projectBId}`, { headers: authA })).status, 404);
    assert.equal(
      (
        await jsonReq(`/projects/${projectBId}`, {
          method: 'PUT',
          headers: authA,
          body: JSON.stringify({ name: 'Hijack' }),
        })
      ).status,
      404,
    );
    assert.equal(
      (await jsonReq(`/projects/${projectBId}`, { method: 'DELETE', headers: authA })).status,
      404,
    );
    assert.equal((await jsonReq(`/tasks/${taskBId}`, { headers: authA })).status, 404);
    assert.equal(
      (
        await jsonReq(`/tasks/${taskBId}`, {
          method: 'PUT',
          headers: authA,
          body: JSON.stringify({ name: 'Hijack' }),
        })
      ).status,
      404,
    );
    assert.equal(
      (await jsonReq(`/tasks/${taskBId}`, { method: 'DELETE', headers: authA })).status,
      404,
    );
    // User A cannot create a task under User B's project
    assert.equal(
      (
        await jsonReq('/tasks', {
          method: 'POST',
          headers: authA,
          body: JSON.stringify({ projectId: projectBId, name: 'Cross-tenant task' }),
        })
      ).status,
      404,
    );

    // Dashboard counts are isolated
    const dashA = await jsonReq('/dashboard', { headers: authA });
    const dashB = await jsonReq('/dashboard', { headers: authB });
    assert.equal(dashA.body.data.totalProjects, 3);
    assert.equal(dashA.body.data.totalTasks, 6);
    assert.equal(dashB.body.data.totalProjects, 1);
    assert.equal(dashB.body.data.totalTasks, 1);
  });
});
