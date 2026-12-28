from django.shortcuts import render
from products.models import Product
from .models import Cart , CartDetail
# Create your views here.


def add_to_cart(request):
    if request.method == "POST":
        proudct_id = request.POST['proudct']
        quantity = request.POST['qt']
        proudct = Product.objects.get(id=proudct_id)
        cart,created = Cart.objects.get_or_create(user=request.user)
        cart_detil , created = CartDetail.objects.get_or_create(
            cart=cart,
            proudct = proudct
        )
        cart_detil.proudct = proudct
        cart_detil.quantity = int(quantity)
        cart_detil.total = quantity* proudct.price
        cart_detil.save()
    
