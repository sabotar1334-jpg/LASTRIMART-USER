import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// In-memory cache for delivery zone
let cachedZone: { coordinates: [number, number][] } | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 120 * 1000; // 2 minutes cache (rarely changes)

export async function GET() {
  try {
    const now = Date.now();
    
    // Return cached data if still valid
    if (cachedZone && (now - cacheTimestamp) < CACHE_DURATION) {
      return NextResponse.json(cachedZone, {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
          'X-Cache': 'HIT'
        }
      });
    }

    const zone = await db.deliveryZone.findUnique({
      where: { id: 'delivery-zone' },
    });

    if (!zone) {
      // Return default delivery zone (same as original)
      const defaultZone = {
        coordinates: [
          [-6.48932651302133, 106.86414684398602],
          [-6.480116106238865, 106.86105693920086],
          [-6.454189614611104, 106.88131298168133],
          [-6.441950825705602, 106.89332927806805],
          [-6.457686357146358, 106.89126934154461],
          [-6.485957911543139, 106.8847462092204],
        ],
      };
      cachedZone = defaultZone;
      cacheTimestamp = now;
      return NextResponse.json(defaultZone, {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
          'X-Cache': 'MISS'
        }
      });
    }

    const zoneData = {
      coordinates: JSON.parse(zone.zoneData || '[]'),
    };
    
    // Update cache
    cachedZone = zoneData;
    cacheTimestamp = now;

    return NextResponse.json(zoneData, {
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        'X-Cache': 'MISS'
      }
    });
  } catch (error) {
    console.error('Error fetching delivery zone:', error);
    
    // Return stale cache on error if available
    if (cachedZone) {
      return NextResponse.json(cachedZone, {
        headers: {
          'Cache-Control': 'public, s-maxage=240',
          'X-Cache': 'STALE'
        }
      });
    }
    
    return NextResponse.json({ error: 'Failed to fetch delivery zone' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { coordinates } = body;

    const zone = await db.deliveryZone.upsert({
      where: { id: 'delivery-zone' },
      update: {
        zoneData: JSON.stringify(coordinates || []),
      },
      create: {
        id: 'delivery-zone',
        zoneData: JSON.stringify(coordinates || []),
      },
    });

    // Invalidate cache
    cachedZone = null;
    cacheTimestamp = 0;

    return NextResponse.json(zone);
  } catch (error) {
    console.error('Error updating delivery zone:', error);
    return NextResponse.json({ error: 'Failed to update delivery zone' }, { status: 500 });
  }
}
