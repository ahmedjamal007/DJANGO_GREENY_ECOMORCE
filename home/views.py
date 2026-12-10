from django.shortcuts import render
from products.models import Product , ProductImage , ProductSpecifications , ProductReview , Brand , Category
# Create your views here.

def home(request):
    sold_proudcts = Product.objects.filter(flag='sale')[:10]
    brands = Brand.objects.all()[:6]
    categories = Category.objects.all()[:6]
    featured_products = Product.objects.filter(flag='featured')[:5]
    new_products = Product.objects.filter(flag='new')[:11]
    context = {
        'sold_proudcts': sold_proudcts,
        'brands': brands,
        'categories': categories,
        'featured_products': featured_products,
        'new_products': new_products,
    }

    return render(request, 'home/home.html',context)