from django.urls import path
from .views import ProductListView , ProductDetailView , BrandListView , BrandDetailView , CategoryListView
from .api import ProudctListAPI , ProudctDetailAPI , BrandListAPI , BrandDetailAPI , CategoryListAPI , CategoryDetailAPI
app_name = 'products'
urlpatterns = [
    path('brands/', BrandListView.as_view(), name='brand-list'),
    path('category/', CategoryListView.as_view(), name='category-list'),
    path('brands/<str:slug>/', BrandDetailView.as_view(), name='brand-detail'),
    path('', ProductListView.as_view(), name='product-list'),
    path('<str:slug>/', ProductDetailView.as_view(), name='product-detail'),
    # api  Proudcts
    path('api/',ProudctListAPI.as_view()),
    path('api/<int:pk>',ProudctDetailAPI.as_view()),

    path('api/brands/',BrandListAPI.as_view()),
    path('api/brands/<int:pk>',BrandDetailAPI.as_view()),

    path('api/category',CategoryListAPI.as_view()),
    path('api/category/<int:pk>',CategoryDetailAPI.as_view()),
]
