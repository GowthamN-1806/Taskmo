import { PrismaClient, ProjectStatus, TaskPriority, TaskStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 10;

async function main() {
  console.log('Seeding TaskFlow database with synthetic test data...');

  const demoPasswordHash = await bcrypt.hash('DemoPass123!', BCRYPT_ROUNDS);
  const secondPasswordHash = await bcrypt.hash('SecondPass123!', BCRYPT_ROUNDS);

  // Synthetic User 1 (primary demo account for web + mobile sync)
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@taskflow.test' },
    update: { fullName: 'Alex Rivera (Test)' },
    create: {
      fullName: 'Alex Rivera (Test)',
      email: 'demo@taskflow.test',
      passwordHash: demoPasswordHash,
    },
  });

  // Synthetic User 2 (used to verify strict ownership isolation in Phase 7)
  const secondUser = await prisma.user.upsert({
    where: { email: 'teammate@taskflow.test' },
    update: { fullName: 'Sam Patel (Test)' },
    create: {
      fullName: 'Sam Patel (Test)',
      email: 'teammate@taskflow.test',
      passwordHash: secondPasswordHash,
    },
  });

  const websiteProjectId = '11111111-1111-4111-8111-111111111101';
  const mobileProjectId = '11111111-1111-4111-8111-111111111102';
  const docsProjectId = '11111111-1111-4111-8111-111111111103';
  const secondUserProjectId = '22222222-2222-4222-8222-222222222201';

  await prisma.project.upsert({
    where: { id: websiteProjectId },
    update: {},
    create: {
      id: websiteProjectId,
      userId: demoUser.id,
      name: 'Website Redesign',
      description: 'Refresh marketing pages with a minimal neutral design system.',
      status: ProjectStatus.IN_PROGRESS,
      startDate: new Date('2026-12-01'),
      endDate: new Date('2027-01-31'),
    },
  });

  await prisma.project.upsert({
    where: { id: mobileProjectId },
    update: {},
    create: {
      id: mobileProjectId,
      userId: demoUser.id,
      name: 'Android Companion App',
      description: 'Build Expo mobile app synced with the shared NestJS API.',
      status: ProjectStatus.IN_PROGRESS,
      startDate: new Date('2026-12-10'),
      endDate: new Date('2027-02-15'),
    },
  });

  await prisma.project.upsert({
    where: { id: docsProjectId },
    update: {},
    create: {
      id: docsProjectId,
      userId: demoUser.id,
      name: 'API Documentation',
      description: 'Document all REST endpoints, auth flow, and deployment steps.',
      status: ProjectStatus.NOT_STARTED,
      startDate: new Date('2027-01-05'),
      endDate: new Date('2027-01-20'),
    },
  });

  await prisma.project.upsert({
    where: { id: secondUserProjectId },
    update: {},
    create: {
      id: secondUserProjectId,
      userId: secondUser.id,
      name: 'Private Sandbox Project',
      description: 'Synthetic project owned by a second user to verify authorization isolation.',
      status: ProjectStatus.COMPLETED,
      startDate: new Date('2026-11-01'),
      endDate: new Date('2026-11-25'),
    },
  });

  const tasksData = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      userId: demoUser.id,
      projectId: websiteProjectId,
      name: 'Audit current navigation layout',
      description: 'List unused links and simplify top-level navigation.',
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.COMPLETED,
      dueDate: new Date('2026-12-20'),
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      userId: demoUser.id,
      projectId: websiteProjectId,
      name: 'Implement responsive dashboard grid',
      description: 'Build stat cards for projects and tasks using neutral borders.',
      priority: TaskPriority.HIGH,
      status: TaskStatus.IN_PROGRESS,
      dueDate: new Date('2027-01-08'),
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      userId: demoUser.id,
      projectId: websiteProjectId,
      name: 'Add empty and error states',
      description: 'Show clear recovery messages when API requests fail.',
      priority: TaskPriority.LOW,
      status: TaskStatus.PENDING,
      dueDate: new Date('2027-01-15'),
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      userId: demoUser.id,
      projectId: mobileProjectId,
      name: 'Configure SecureStore token helper',
      description: 'Persist JWT securely inside Android Keystore via expo-secure-store.',
      priority: TaskPriority.HIGH,
      status: TaskStatus.PENDING,
      dueDate: new Date('2027-01-10'),
    },
    {
      id: '33333333-3333-4333-8333-333333333305',
      userId: demoUser.id,
      projectId: mobileProjectId,
      name: 'Add pull-to-refresh on task list',
      description: 'Verify cross-platform sync with the web application.',
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.IN_PROGRESS,
      dueDate: new Date('2027-01-12'),
    },
    {
      id: '33333333-3333-4333-8333-333333333306',
      userId: demoUser.id,
      projectId: docsProjectId,
      name: 'Write ER diagram and setup guide',
      description: 'Include Prisma migration commands for Supabase PostgreSQL.',
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.COMPLETED,
      dueDate: new Date('2026-12-30'),
    },
    {
      id: '44444444-4444-4444-8444-444444444401',
      userId: secondUser.id,
      projectId: secondUserProjectId,
      name: 'Isolated test task',
      description: 'Must never be readable or editable by demo@taskflow.test.',
      priority: TaskPriority.HIGH,
      status: TaskStatus.PENDING,
      dueDate: new Date('2027-01-20'),
    },
  ];

  for (const task of tasksData) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {},
      create: task,
    });
  }

  console.log('Seed completed: 2 synthetic users, 4 projects, 7 tasks.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
