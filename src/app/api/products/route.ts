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

export async function GET() {
  try {
    const db = getFirebaseDatabase();
    const productsRef = ref(db, 'products');
    const snapshot = await get(productsRef);
    
    if (!snapshot.exists()) {
      return NextResponse.json([]);
    }
    
    const data = snapshot.val();
    
    // Convert Firebase object to array with IDs
    const products: Product[] = Object.keys(data).map(key => ({
      id: key,
      ...data[key],
    }));
    
    // Filter active products
    const activeProducts = products.filter(p => p.isActive !== false);
    
    return NextResponse.json(activeProducts);
  } catch (error) {
    console.error('Error fetching products from Firebase:', error);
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
    
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error deleting product from Firebase:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
