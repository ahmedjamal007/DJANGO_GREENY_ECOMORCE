from .models import Profie
def auth_user(request):
    user = ''
    if request.user.is_authenticated:
        user = Profie.objects.filter(
            user = request.user
        ).first()
    return {'user':user}