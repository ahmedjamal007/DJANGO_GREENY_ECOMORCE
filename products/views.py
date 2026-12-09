from django.shortcuts import render
from django.views.generic import ListView, DetailView
from .models import Product , ProductImage , ProductSpecifications , ProductReview
# Create your views here.

class ProductListView(ListView):
    model = Product
    context_object_name = 'products'
    paginate_by = 12


class ProductDetailView(DetailView):
    model = Product
    context_object_name = 'product'
    '''
    
    '''
    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['related_products'] = Product.objects.filter(category=self.object.category).exclude(id=self.object.id)[:4]
        product = self.get_object()
        context['productimages'] = ProductImage.objects.filter(product=product)
        context['product_specifications'] = ProductSpecifications.objects.filter(product=product).first()
        context['product_reviews'] = ProductReview.objects.filter(product=product)
        return context
