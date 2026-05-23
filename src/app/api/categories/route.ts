import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get } from 'firebase/database';

// In-memory cache for categories
let cachedCategories: string[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 60 * 1000; // 60 seconds cache

export async function GET() {
  try {
    const now = Date.now();
    
    // Return cached data if still valid
    if (cachedCategories && (now - cacheTimestamp) < CACHE_DURATION) {
      return NextResponse.json(cachedCategories, {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
          'X-Cache': 'HIT'
        }
      });
    }

    const db = getFirebaseDatabase();
    const productsRef = ref(db, 'products');
    const snapshot = await get(productsRef);

    if (!snapshot.exists()) {
      cachedCategories = [];
      cacheTimestamp = now;
      return NextResponse.json([], {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
          'X-Cache': 'MISS'
        }
      });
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
    
    // Update cache
    cachedCategories = categories;
    cacheTimestamp = now;

    return NextResponse.json(categories, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        'X-Cache': 'MISS'
      }
    });
  } catch (error) {
    console.error('Error fetching categories from Firebase:', error);
    
    // Return stale cache on error if available
    if (cachedCategories) {
      return NextResponse.json(cachedCategories, {
        headers: {
          'Cache-Control': 'public, s-maxage=120',
          'X-Cache': 'STALE'
        }
      });
    }
    
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}
