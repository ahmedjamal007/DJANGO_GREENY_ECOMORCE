from django.shortcuts import render
from django.views.generic import ListView, DetailView
from .models import Product , ProductImage , ProductSpecifications , ProductReview , Brand , Category
from django.db.models import Count
# Create your views here.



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


class CategoryListView(ListView):
    model = Category
    context_object_name = 'categories'
    template_name = 'category/category_list.html'
    paginate_by = 10
    per_page_options = (10, 20, 30)

    def get_paginate_by(self, queryset):
        # Let the "Show" dropdown pick the page size, but only from the allowed values.
        try:
            per_page = int(self.request.GET.get('per_page', self.paginate_by))
        except ValueError:
            return self.paginate_by
        return per_page if per_page in self.per_page_options else self.paginate_by

    def get_queryset(self):
        return (
            super().get_queryset()
            .annotate(product_count=Count('products_category'))
            .order_by('name')
        )

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        page_obj = context['page_obj']
        context['page_range'] = page_obj.paginator.get_elided_page_range(
            page_obj.number, on_each_side=2, on_ends=1
        )
        context['per_page'] = page_obj.paginator.per_page
        context['per_page_options'] = self.per_page_options
        return context