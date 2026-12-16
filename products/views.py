from django.shortcuts import render
from django.views.generic import ListView, DetailView
from .models import Product , ProductImage , ProductSpecifications , ProductReview , Brand , Category
from django.db.models import Count
# Create your views here.


"""def proudct_price_fliter(min:int,max:int) -> object:

    return Product.objects.filter(price__range=(min, max)).order_by('price')

def proudct_brand_fliter(brand:str) -> object:

    return Product.objects.get_or_404(brand=brand).order_by('name')

def proudct_brand_catgory(category:str) -> object:

    return Product.objects.get_or_404(category=category).order_by('name')

def proudct_flag_fliter(flag:str) -> object:

    return Product.objects.filter(flag=flag).order_by('name')

def proudct_review_fliter(review:int) -> object:

    return Product.objects.filter(productreview__rating__gte=review).order_by('name')

"""
class ProductListView(ListView):
    model = Product
    context_object_name = 'products'
    paginate_by = 51

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['flags'] = Product.objects.values('flag').annotate(flag_count=Count('name')).order_by('-flag_count')
        context['brands'] = Brand.objects.values('name').annotate(product_count=Count('products_brand')).order_by('-product_count')
        context['category'] = Category.objects.values('name').annotate(product_count=Count('products_category')).order_by('-product_count')
        return context

class ProductDetailView(DetailView):
    model = Product
    context_object_name = 'product'
    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['related_products'] = Product.objects.filter(category=self.object.category).exclude(id=self.object.id)[:4]
        product = self.get_object()
        context['productimages'] = ProductImage.objects.filter(product=product)
        context['product_specifications'] = ProductSpecifications.objects.filter(product=product).first()
        context['product_reviews'] = ProductReview.objects.filter(product=product)


class BrandListView(ListView):
    model = Brand
    context_object_name = 'brands'
    template_name = 'brand/brand_list.html'
    paginate_by = 10

    def get_queryset(self):
        return (
            super().get_queryset()
            .annotate(product_count=Count('products_brand'))
            .order_by('name')
        )


class BrandDetailView(DetailView):
    model = Brand
    context_object_name = 'brand'
    template_name = 'brand/brand_detail.html'

    def get_queryset(self):
        return super().get_queryset().annotate(product_count=Count('products_brand'))

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['brand_products'] = self.object.products_brand.all()
        return context
