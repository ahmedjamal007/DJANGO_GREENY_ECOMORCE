from django.shortcuts import render
from products.models import Product
# Create your views here.


def add_to_cart(request):
    if request.method == "POST":
        proudct_id = request.POST['proudct']
        quantity = request.POST['qt']
        proudct = Product.objects.get(id=proudct_id)
        print(f"this proudct is {proudct} the price is {proudct.price} and the quantity is {quantity}  ")
