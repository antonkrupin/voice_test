import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

async function main() {
  const profilesDir = path.resolve(__dirname, '..', 'profiles');

  if (!fs.existsSync(profilesDir)) {
    console.log('⚠️  Папка profiles не найдена, пропускаю seed');
    return;
  }

  const files = fs.readdirSync(profilesDir).filter((f) => f.endsWith('.json'));

  if (files.length === 0) {
    console.log('⚠️  В папке profiles нет .json-файлов');
    return;
  }

  for (const file of files) {
    const content = fs.readFileSync(path.join(profilesDir, file), 'utf-8');
    const data = JSON.parse(content);
    const id = file.replace('.json', '');

    await prisma.profile.upsert({
      where: { id },
      update: {
        name: data.name,
        keywords: data.keywords || [],
        specificRules: data.specific_rules || [],
        terminologyHints: data.terminology_hints || '',
        isActive: true,
      },
      create: {
        id,
        name: data.name,
        keywords: data.keywords || [],
        specificRules: data.specific_rules || [],
        terminologyHints: data.terminology_hints || '',
        isActive: true,
      },
    });

    console.log(`✅ Загружен профиль: ${data.name}`);
  }

  console.log(`\n📊 Всего профилей загружено: ${files.length}`);
}

main()
  .catch((e) => {
    console.error('❌ Ошибка seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });