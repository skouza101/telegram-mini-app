'use server';

import { db } from '@/lib/db';

export async function syncUserData(
  telegramId: string, 
  username: string | undefined, 
  score: number, 
  energy: number, 
  maxEnergy: number,
  clickValue: number,
  upgradeLevelsStr: string
) {
  try {
    const user = await db.user.upsert({
      where: { id: telegramId },
      update: {
        username,
        score,
        energy,
        maxEnergy,
        clickValue,
        upgradeLevels: upgradeLevelsStr,
        lastEnergySync: new Date()
      },
      create: {
        id: telegramId,
        username,
        score,
        energy,
        maxEnergy,
        clickValue,
        upgradeLevels: upgradeLevelsStr,
      }
    });
    return { success: true, user };
  } catch (error) {
    console.error('Failed to sync user data:', error);
    return { success: false, error: 'Database error' };
  }
}

export async function getUserData(telegramId: string) {
  try {
    const user = await db.user.findUnique({
      where: { id: telegramId }
    });
    return { success: true, user };
  } catch (error) {
    console.error('Failed to fetch user:', error);
    return { success: false, error: 'Database error' };
  }
}
