<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_user_passwords_are_hashed_with_bcrypt_60_chars(): void
    {
        $this->seed(DatabaseSeeder::class);

        $users = User::all();
        $this->assertGreaterThan(0, $users->count());

        foreach ($users as $user) {
            $this->assertEquals(60, strlen($user->password));
            $this->assertMatchesRegularExpression('/^\$2[aby]\$\d{2}\$/', $user->password);
            $this->assertNotEquals('password', $user->password);
        }

        $admin = User::where('role', 'admin')->firstOrFail();
        $this->assertTrue(Hash::check('password123', $admin->password));
    }

    public function test_anggota_cannot_access_admin_routes_and_receives_403_forbidden(): void
    {
        $this->seed(DatabaseSeeder::class);

        $member = User::where('role', 'anggota')->firstOrFail();

        $this->actingAs($member)->get('/kriteria')->assertForbidden();
        $this->actingAs($member)->get('/debitur')->assertForbidden();
        $this->actingAs($member)->get('/spk-saw')->assertForbidden();
    }

    public function test_admin_can_access_protected_admin_routes(): void
    {
        $this->seed(DatabaseSeeder::class);

        $admin = User::where('role', 'admin')->firstOrFail();

        $this->actingAs($admin)->get('/kriteria')->assertOk();
        $this->actingAs($admin)->get('/debitur')->assertOk();
        $this->actingAs($admin)->get('/spk-saw')->assertOk();
    }
}
