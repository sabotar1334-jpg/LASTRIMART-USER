import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    // Check if delivery zone exists locally
    const existingZone = await db.deliveryZone.findUnique({
      where: { id: 'delivery-zone' },
    });
    
    if (!existingZone) {
      // Create default delivery zone (local)
      await db.deliveryZone.create({
        data: {
          id: 'delivery-zone',
          zoneData: JSON.stringify([
            [-6.48932651302133, 106.86414684398602],
            [-6.480116106238865, 106.86105693920086],
            [-6.454189614611104, 106.88131298168133],
            [-6.441950825705602, 106.89332927806805],
            [-6.457686357146358, 106.89126934154461],
            [-6.485957911543139, 106.8847462092204],
          ]),
        },
      });
    }
    
    return NextResponse.json({ 
      message: 'Local database initialized. Products and operational settings are fetched from Firebase.',
      note: 'Products: Firebase | Operational: Firebase | Delivery Zone: Local DB'
    });
  } catch (error) {
    console.error('Error initializing database:', error);
    return NextResponse.json({ error: 'Failed to initialize database' }, { status: 500 });
  }
}
