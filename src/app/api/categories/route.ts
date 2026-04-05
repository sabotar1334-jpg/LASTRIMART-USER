import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get } from 'firebase/database';

export async function GET() {
  try {
    const db = getFirebaseDatabase();
    const productsRef = ref(db, 'products');
    const snapshot = await get(productsRef);
    
    if (!snapshot.exists()) {
      return NextResponse.json([]);
    }
    
    const data = snapshot.val();
    
    // Convert Firebase object to array
    const products = Object.keys(data).map(key => ({
      id: key,
      ...data[key],
    }));
    
    // Filter active products and get unique categories
    const categories = [...new Set(
      products
        .filter((p: { isActive?: boolean; category?: string }) => p.isActive !== false && p.category && p.category.trim() !== '')
        .map((p: { category: string }) => p.category)
    )].sort();
    
    return NextResponse.json(categories);
  } catch (error) {
    console.error('Error fetching categories from Firebase:', error);
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}
