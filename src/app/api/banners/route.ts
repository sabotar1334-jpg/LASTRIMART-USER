import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get, set, push, remove } from 'firebase/database';

interface Banner {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  imageUrl: string;
  category: string;
  order?: number;
  isActive?: boolean;
}

export async function GET() {
  try {
    const db = getFirebaseDatabase();
    const bannersRef = ref(db, 'banners');
    const snapshot = await get(bannersRef);
    
    if (!snapshot.exists()) {
      return NextResponse.json([]);
    }
    
    const data = snapshot.val();
    
    // Convert Firebase object to array with IDs
    const banners: Banner[] = Object.keys(data).map(key => ({
      id: key,
      ...data[key],
    }));
    
    // Filter active banners and sort by order
    const activeBanners = banners
      .filter(b => b.isActive !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    
    return NextResponse.json(activeBanners);
  } catch (error) {
    console.error('Error fetching banners from Firebase:', error);
    return NextResponse.json({ error: 'Failed to fetch banners' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, subtitle, tag, imageUrl, category, order } = body;
    
    const db = getFirebaseDatabase();
    const bannersRef = ref(db, 'banners');
    
    // Generate a new key
    const newBannerRef = push(bannersRef);
    const newId = newBannerRef.key;
    
    const bannerData = {
      title,
      subtitle: subtitle || '',
      tag: tag || 'NEW',
      imageUrl: imageUrl || '',
      category: category || '',
      order: order || 0,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    await set(newBannerRef, bannerData);
    
    return NextResponse.json({
      id: newId,
      ...bannerData,
    });
  } catch (error) {
    console.error('Error creating banner in Firebase:', error);
    return NextResponse.json({ error: 'Failed to create banner' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Banner ID is required' }, { status: 400 });
    }
    
    const db = getFirebaseDatabase();
    const bannerRef = ref(db, `banners/${id}`);
    
    await remove(bannerRef);
    
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error deleting banner from Firebase:', error);
    return NextResponse.json({ error: 'Failed to delete banner' }, { status: 500 });
  }
}
