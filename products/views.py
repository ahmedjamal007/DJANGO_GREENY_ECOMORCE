from django.shortcuts import render
from django.views.generic import ListView, DetailView
from .models import Product , ProductImage , ProductSpecifications , ProductReview , Brand
from django.db.models import Count
# Create your views here.

class ProductListView(ListView):
    model = Product
    context_object_name = 'products'
    paginate_by = 12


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
        return context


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
