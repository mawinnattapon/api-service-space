import { AppDataSource } from '../data-source';
import { User } from '../../../modules/users/entities/user.entity';
import { UserRole } from '../../../common/enums/user-role.enum';
import * as bcrypt from 'bcrypt';

async function seed(): Promise<void> {
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository(User);
  const existing = await userRepo.findOneBy({ email: 'admin@example.com' });

  if (existing) {
    console.log('Seed: Admin user already exists, skipping.');
  } else {
    const admin = userRepo.create({
      fullName: 'Admin User',
      email: 'admin@example.com',
      password: await bcrypt.hash('Admin@1234', 10),
      role: UserRole.ADMIN,
      isVerified: true,
    });
    await userRepo.save(admin);
    console.log('Seed: Admin user created → admin@example.com / Admin@1234');
  }

  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
