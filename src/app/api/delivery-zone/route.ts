import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const zone = await db.deliveryZone.findUnique({
      where: { id: 'delivery-zone' },
    });
    
    if (!zone) {
      // Return default delivery zone (same as original)
      return NextResponse.json({
        coordinates: [
          [-6.48932651302133, 106.86414684398602],
          [-6.480116106238865, 106.86105693920086],
          [-6.454189614611104, 106.88131298168133],
          [-6.441950825705602, 106.89332927806805],
          [-6.457686357146358, 106.89126934154461],
          [-6.485957911543139, 106.8847462092204],
        ],
      });
    }
    
    return NextResponse.json({
      coordinates: JSON.parse(zone.zoneData || '[]'),
    });
  } catch (error) {
    console.error('Error fetching delivery zone:', error);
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
    
    return NextResponse.json(zone);
  } catch (error) {
    console.error('Error updating delivery zone:', error);
    return NextResponse.json({ error: 'Failed to update delivery zone' }, { status: 500 });
  }
}
