import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get, set } from 'firebase/database';

interface OperationalData {
  isOpen: boolean;
  messages: string[];
  schedule: Record<string, { enabled: boolean; open: string; close: string }>;
}

// In-memory cache for operational settings
let cachedOperational: OperationalData | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 15 * 1000; // 15 seconds cache (more frequent updates needed)

export async function GET() {
  try {
    const now = Date.now();
    
    // Return cached data if still valid
    if (cachedOperational && (now - cacheTimestamp) < CACHE_DURATION) {
      return NextResponse.json(cachedOperational, {
        headers: {
          'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60',
          'X-Cache': 'HIT'
        }
      });
    }

    const db = getFirebaseDatabase();
    const operationalRef = ref(db, 'operational');
    const snapshot = await get(operationalRef);

    if (!snapshot.exists()) {
      // Return default settings if not found in Firebase
      const defaultData = {
        isOpen: true,
        messages: ['SEDANG MAINTENANCE.'],
        schedule: {
          sunday: { enabled: true, open: '08:00', close: '00:00' },
          monday: { enabled: true, open: '08:00', close: '00:00' },
          tuesday: { enabled: true, open: '08:00', close: '00:00' },
          wednesday: { enabled: true, open: '08:00', close: '00:00' },
          thursday: { enabled: true, open: '08:00', close: '00:00' },
          friday: { enabled: true, open: '08:00', close: '00:00' },
          saturday: { enabled: true, open: '08:00', close: '00:00' },
        },
      };
      cachedOperational = defaultData;
      cacheTimestamp = now;
      return NextResponse.json(defaultData, {
        headers: {
          'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60',
          'X-Cache': 'MISS'
        }
      });
    }

    const data = snapshot.val();
    const operationalData = {
      isOpen: data.isOpen ?? true,
      messages: data.messages || ['SEDANG MAINTENANCE.'],
      schedule: data.schedule || {},
    };
    
    // Update cache
    cachedOperational = operationalData;
    cacheTimestamp = now;

    return NextResponse.json(operationalData, {
      headers: {
        'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60',
        'X-Cache': 'MISS'
      }
    });
  } catch (error) {
    console.error('Error fetching operational settings from Firebase:', error);
    
    // Return default on error or stale cache if available
    if (cachedOperational) {
      return NextResponse.json(cachedOperational, {
        headers: {
          'Cache-Control': 'public, s-maxage=30',
          'X-Cache': 'STALE'
        }
      });
    }
    
    // Return default on error
    const defaultData = {
      isOpen: true,
      messages: ['SEDANG MAINTENANCE.'],
      schedule: {
        sunday: { enabled: true, open: '08:00', close: '00:00' },
        monday: { enabled: true, open: '08:00', close: '00:00' },
        tuesday: { enabled: true, open: '08:00', close: '00:00' },
        wednesday: { enabled: true, open: '08:00', close: '00:00' },
        thursday: { enabled: true, open: '08:00', close: '00:00' },
        friday: { enabled: true, open: '08:00', close: '00:00' },
        saturday: { enabled: true, open: '08:00', close: '00:00' },
      },
    };
    return NextResponse.json(defaultData, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { isOpen, messages, schedule } = body;

    const db = getFirebaseDatabase();
    const operationalRef = ref(db, 'operational');

    await set(operationalRef, {
      isOpen,
      messages: messages || [],
      schedule: schedule || {},
    });

    // Invalidate cache
    cachedOperational = null;
    cacheTimestamp = 0;

    return NextResponse.json({
      success: true,
      message: 'Operational settings updated in Firebase'
    });
  } catch (error) {
    console.error('Error updating operational settings in Firebase:', error);
    return NextResponse.json({ error: 'Failed to update operational settings' }, { status: 500 });
  }
}
