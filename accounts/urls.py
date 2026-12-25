from django.urls import path
from .views import (
    user_profile, update_profile,
    add_contact, edit_contact, delete_contact,
    add_address, edit_address, delete_address,
    signup, activate, resend_code, find_pending_account,
)
app_name = 'accounts'

urlpatterns = [
    path('profile/',user_profile,name='profile'),
    path('profile/update/',update_profile,name='profile-update'),
    path('profile/contacts/add/',add_contact,name='contact-add'),
    path('profile/contacts/<int:pk>/edit/',edit_contact,name='contact-edit'),
    path('profile/contacts/<int:pk>/delete/',delete_contact,name='contact-delete'),
    path('profile/addresses/add/',add_address,name='address-add'),
    path('profile/addresses/<int:pk>/edit/',edit_address,name='address-edit'),
    path('profile/addresses/<int:pk>/delete/',delete_address,name='address-delete'),
    path('signup/',signup,name='signup'),
    path('activate/',find_pending_account,name='find-pending'),
    path('activate/<str:username>/',activate,name='activate'),
    path('activate/<str:username>/resend/',resend_code,name='resend-code'),
]
