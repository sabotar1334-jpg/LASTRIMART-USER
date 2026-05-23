import { NextResponse } from 'next/server';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, get, set, remove, push } from 'firebase/database';

interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  category: string;
  description?: string | null;
  imageUrl1?: string | null;
  imageUrl2?: string | null;
  imageUrl3?: string | null;
  isActive?: boolean;
  stock?: number;
}

// In-memory cache for products
let cachedProducts: Product[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 30 * 1000; // 30 seconds cache

export async function GET() {
  try {
    const now = Date.now();
    
    // Return cached data if still valid
    if (cachedProducts && (now - cacheTimestamp) < CACHE_DURATION) {
      return NextResponse.json(cachedProducts, {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
          'X-Cache': 'HIT'
        }
      });
    }

    const db = getFirebaseDatabase();
    const productsRef = ref(db, 'products');
    const snapshot = await get(productsRef);
    
    if (!snapshot.exists()) {
      cachedProducts = [];
      cacheTimestamp = now;
      return NextResponse.json([], {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
          'X-Cache': 'MISS'
        }
      });
    }
    
    const data = snapshot.val();
    
    // Convert Firebase object to array with IDs
    const products: Product[] = Object.keys(data).map(key => ({
      id: key,
      ...data[key],
    }));
    
    // Filter active products
    const activeProducts = products.filter(p => p.isActive !== false);
    
    // Update cache
    cachedProducts = activeProducts;
    cacheTimestamp = now;
    
    return NextResponse.json(activeProducts, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        'X-Cache': 'MISS'
      }
    });
  } catch (error) {
    console.error('Error fetching products from Firebase:', error);
    
    // Return stale cache on error if available
    if (cachedProducts) {
      return NextResponse.json(cachedProducts, {
        headers: {
          'Cache-Control': 'public, s-maxage=60',
          'X-Cache': 'STALE'
        }
      });
    }
    
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, price, originalPrice, category, description, imageUrl1, imageUrl2, imageUrl3 } = body;
    
    const db = getFirebaseDatabase();
    const productsRef = ref(db, 'products');
    
    // Generate a new key
    const newProductRef = push(productsRef);
    const newId = newProductRef.key;
    
    const productData = {
      name,
      price: parseFloat(price),
      originalPrice: originalPrice ? parseFloat(originalPrice) : null,
      category,
      description: description || null,
      imageUrl1: imageUrl1 || null,
      imageUrl2: imageUrl2 || null,
      imageUrl3: imageUrl3 || null,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    await set(newProductRef, productData);
    
    // Invalidate cache
    cachedProducts = null;
    cacheTimestamp = 0;
    
    return NextResponse.json({
      id: newId,
      ...productData,
    });
  } catch (error) {
    console.error('Error creating product in Firebase:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;
    
    if (!id) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
    }
    
    const db = getFirebaseDatabase();
    const productRef = ref(db, `products/${id}`);
    
    await set(productRef, {
      ...updateData,
      updatedAt: new Date().toISOString(),
    });
    
    // Invalidate cache
    cachedProducts = null;
    cacheTimestamp = 0;
    
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error updating product in Firebase:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
    }
    
    const db = getFirebaseDatabase();
    const productRef = ref(db, `products/${id}`);
    
    await remove(productRef);
    
    // Invalidate cache
    cachedProducts = null;
    cacheTimestamp = 0;
    
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error deleting product from Firebase:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
