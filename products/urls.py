from django.urls import path
from .views import ProductListView , ProductDetailView , BrandListView , BrandDetailView , CategoryListView
app_name = 'products'
urlpatterns = [
    path('brands/', BrandListView.as_view(), name='brand-list'),
    path('category/', CategoryListView.as_view(), name='category-list'),
    path('brands/<str:slug>/', BrandDetailView.as_view(), name='brand-detail'),
    path('', ProductListView.as_view(), name='product-list'),
    path('<str:slug>/', ProductDetailView.as_view(), name='product-detail'),
    
    
]
