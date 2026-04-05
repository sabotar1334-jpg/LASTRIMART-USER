import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get, set } from 'firebase/database';

interface OperationalData {
  isOpen: boolean;
  messages: string[];
  schedule: Record<string, { enabled: boolean; open: string; close: string }>;
}

export async function GET() {
  try {
    const db = getFirebaseDatabase();
    const operationalRef = ref(db, 'operational');
    const snapshot = await get(operationalRef);
    
    if (!snapshot.exists()) {
      // Return default settings if not found in Firebase
      return NextResponse.json({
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
      });
    }
    
    const data = snapshot.val();
    
    return NextResponse.json({
      isOpen: data.isOpen ?? true,
      messages: data.messages || ['SEDANG MAINTENANCE.'],
      schedule: data.schedule || {},
    });
  } catch (error) {
    console.error('Error fetching operational settings from Firebase:', error);
    // Return default on error
    return NextResponse.json({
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
    });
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
    
    return NextResponse.json({ 
      success: true,
      message: 'Operational settings updated in Firebase' 
    });
  } catch (error) {
    console.error('Error updating operational settings in Firebase:', error);
    return NextResponse.json({ error: 'Failed to update operational settings' }, { status: 500 });
  }
}
